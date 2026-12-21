/**
 * Virtuagym member upsert after a gym pass, membership purchase, or /alta signup.
 *
 * Idempotent: looks the member up by email, then creates or updates.
 * Invitation is triggered by Virtuagym when the club has auto-invite on,
 * and we also call activate_user with connect_to_existing so an existing
 * app account can be linked.
 *
 * Missing credentials skip the call so preview deploys stay green.
 */

export interface VirtuagymMemberInput {
  email: string;
  name?: string;
  firstname?: string;
  lastname?: string;
  phone?: string;
  dni?: string;
  street?: string;
  zipCode?: string;
  place?: string;
  socialHandle?: string;
  externalId: string;
}

interface VirtuagymMember {
  member_id?: number;
  email?: string;
}

interface VirtuagymListResponse {
  result?: VirtuagymMember[];
}

function clubId(): string {
  return process.env.VIRTUAGYM_CLUB_ID ?? "98431";
}

function credentials(): { apiKey: string; clubSecret: string } | null {
  const apiKey = process.env.VIRTUAGYM_API_KEY ?? "";
  const clubSecret = process.env.VIRTUAGYM_CLUB_SECRET ?? "";
  if (apiKey === "") return null;
  return { apiKey, clubSecret };
}

function splitName(
  name: string | undefined,
  explicitFirst?: string,
  explicitLast?: string,
): {
  firstname: string;
  lastname: string;
} {
  const first = (explicitFirst ?? "").trim();
  const last = (explicitLast ?? "").trim();
  if (first !== "" && last !== "") {
    return { firstname: first, lastname: last };
  }
  const trimmed = (name ?? "").trim();
  if (trimmed === "") return { firstname: first || "Socio", lastname: last || "Social Gym" };
  const parts = trimmed.split(/\s+/);
  const firstname = first || parts[0] || "Socio";
  const lastname = last || parts.slice(1).join(" ") || "Social Gym";
  return { firstname, lastname };
}

function endpoint(path: string, creds: { apiKey: string; clubSecret: string }) {
  const params = new URLSearchParams({ api_key: creds.apiKey });
  if (creds.clubSecret !== "") params.set("club_secret", creds.clubSecret);
  return `https://api.virtuagym.com/api/v1/club/${clubId()}${path}?${params.toString()}`;
}

async function findByEmail(
  email: string,
  creds: { apiKey: string; clubSecret: string },
): Promise<VirtuagymMember | undefined> {
  const url = `${endpoint("/member", creds)}&email=${encodeURIComponent(email)}`;
  const response = await fetch(url, { method: "GET" });
  if (!response.ok) return undefined;
  const body = (await response.json()) as VirtuagymListResponse;
  return body.result?.[0];
}

async function invite(
  email: string,
  memberId: number | undefined,
  creds: { apiKey: string; clubSecret: string },
): Promise<void> {
  const identifier =
    memberId === undefined
      ? { type: "email", value: email }
      : { type: "member_id", value: memberId };

  await fetch(endpoint("/member/activate_user", creds), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email,
      connect_to_existing: true,
      member_identifier: identifier,
      timezone: "Europe/Madrid",
    }),
  });
}

export async function upsertVirtuagymMember(
  input: VirtuagymMemberInput,
): Promise<{ skipped: boolean; memberId?: number }> {
  const creds = credentials();
  if (creds === null) {
    console.info("Virtuagym sync skipped: VIRTUAGYM_API_KEY is not set");
    return { skipped: true };
  }

  const { firstname, lastname } = splitName(
    input.name,
    input.firstname,
    input.lastname,
  );

  const noteParts: string[] = [];
  if (input.dni) noteParts.push(`DNI/NIE: ${input.dni}`);
  if (input.socialHandle) {
    noteParts.push(`RRSS (sorteo mensual): ${input.socialHandle}`);
  }

  const payload: Record<string, unknown> = {
    firstname,
    lastname,
    email: input.email,
    mobile: input.phone,
    phone: input.phone,
    external_id: input.externalId,
    lang: "es",
    country: "ES",
    active: true,
  };

  if (input.street) payload.street = input.street;
  if (input.zipCode) payload.zip_code = input.zipCode;
  if (input.place) payload.place = input.place;
  if (input.dni) payload.member_code = input.dni;
  if (noteParts.length > 0) payload.notes = noteParts.join(" · ");

  try {
    const existing = await findByEmail(input.email, creds);
    const path =
      existing?.member_id === undefined
        ? "/member/create_or_update"
        : `/member/${String(existing.member_id)}`;

    const response = await fetch(endpoint(path, creds), {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error(
        `Virtuagym upsert failed: HTTP ${String(response.status)}`,
      );
    }

    const body = (await response.json()) as {
      result?: VirtuagymMember | VirtuagymMember[];
    };
    const result = Array.isArray(body.result) ? body.result[0] : body.result;
    const memberId = result?.member_id ?? existing?.member_id;

    try {
      await invite(input.email, memberId, creds);
    } catch (error) {
      console.error("Virtuagym invitation failed", error);
    }

    if (memberId === undefined) {
      throw new Error("Virtuagym upsert returned no member_id");
    }
    return { skipped: false, memberId };
  } catch (error) {
    console.error("Virtuagym sync failed", error);
    throw error;
  }
}

/**
 * Membership assignment / termination.
 *
 * UNVERIFIED: Virtuagym's public API v1 docs are private (api@virtuagym.com)
 * and read-only probing found no documented membership endpoint. Paths are
 * therefore configurable and the feature is OFF unless
 * VIRTUAGYM_ASSIGN_ENABLED=1. Defaults are best guesses; confirm before enabling.
 */
export function membershipAssignmentEnabled(): boolean {
  return process.env.VIRTUAGYM_ASSIGN_ENABLED === "1";
}

function membershipPath(template: string, memberId: number): string {
  return template.replace("{memberId}", String(memberId));
}

export async function assignVirtuagymMembership(input: {
  memberId: number;
  membershipId: number;
  startDate: string;
  reference: string;
}): Promise<void> {
  const creds = credentials();
  if (creds === null) return;
  const path = membershipPath(
    process.env.VIRTUAGYM_ASSIGN_PATH ?? "/member/{memberId}/memberships",
    input.memberId,
  );
  const response = await fetch(endpoint(path, creds), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      membership_id: input.membershipId,
      start_date: input.startDate,
      external_reference: input.reference,
    }),
  });
  if (!response.ok) {
    throw new Error(
      `Virtuagym membership assignment failed: HTTP ${String(response.status)}`,
    );
  }
}

export async function findVirtuagymMemberId(
  email: string,
): Promise<number | undefined> {
  const creds = credentials();
  if (creds === null) return undefined;
  const member = await findByEmail(email, creds);
  return member?.member_id;
}

export async function endVirtuagymMembership(input: {
  memberId: number;
  endDate: string;
}): Promise<void> {
  const creds = credentials();
  if (creds === null) return;
  const path = membershipPath(
    process.env.VIRTUAGYM_END_PATH ?? "/member/{memberId}/memberships/end",
    input.memberId,
  );
  const response = await fetch(endpoint(path, creds), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ end_date: input.endDate }),
  });
  if (!response.ok) {
    throw new Error(
      `Virtuagym membership end failed: HTTP ${String(response.status)}`,
    );
  }
}
