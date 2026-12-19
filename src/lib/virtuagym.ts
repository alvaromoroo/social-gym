/**
 * Virtuagym member upsert after a gym pass or membership purchase.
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
  phone?: string;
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

function splitName(name: string | undefined): {
  firstname: string;
  lastname: string;
} {
  const trimmed = (name ?? "").trim();
  if (trimmed === "") return { firstname: "Socio", lastname: "Social Gym" };
  const parts = trimmed.split(/\s+/);
  const firstname = parts[0] ?? "Socio";
  const lastname = parts.slice(1).join(" ") || "Social Gym";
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

  const { firstname, lastname } = splitName(input.name);
  const payload = {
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
      console.error(
        "Virtuagym upsert failed",
        response.status,
        await response.text(),
      );
      return { skipped: false };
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

    return { skipped: false, memberId };
  } catch (error) {
    console.error("Virtuagym sync failed", error);
    return { skipped: false };
  }
}
