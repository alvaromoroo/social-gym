/**
 * Virtuagym member upsert after a gym pass, membership purchase, or /alta signup.
 *
 * Idempotent: looks the member up by exact email match, then creates or updates.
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
  /**
   * When false (public unauthenticated forms like /alta), an existing member
   * with the same email will NOT be overwritten. Defaults to true for trusted
   * server-side flows (e.g. Stripe webhooks).
   */
  allowUpdateExisting?: boolean;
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

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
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
  if (trimmed === "")
    return { firstname: first || "Socio", lastname: last || "Social Gym" };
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
  const normalized = normalizeEmail(email);
  if (normalized === "") return undefined;
  const url = `${endpoint("/member", creds)}&email=${encodeURIComponent(normalized)}`;
  const response = await fetch(url, { method: "GET" });
  if (!response.ok) return undefined;
  const body = (await response.json()) as VirtuagymListResponse;
  return body.result?.find(
    (m) => normalizeEmail(m.email ?? "") === normalized,
  );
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
): Promise<{ skipped: boolean; memberId?: number; alreadyExists?: boolean }> {
  const creds = credentials();
  if (creds === null) {
    console.info("Virtuagym sync skipped: VIRTUAGYM_API_KEY is not set");
    return { skipped: true };
  }

  const normalizedEmail = normalizeEmail(input.email);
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
    email: normalizedEmail,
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
    const existing = await findByEmail(normalizedEmail, creds);
    if (
      existing?.member_id !== undefined &&
      input.allowUpdateExisting === false
    ) {
      return {
        skipped: false,
        memberId: existing.member_id,
        alreadyExists: true,
      };
    }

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
      await invite(normalizedEmail, memberId, creds);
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

export interface VirtuagymRenewalLookup {
  found: boolean;
  firstName?: string;
  renewalDate?: string;
  planLabel?: string;
}

interface VirtuagymMemberDetail extends VirtuagymMember {
  firstname?: string;
  first_name?: string;
  active?: boolean;
  end_date?: string;
  renewal_date?: string;
  next_payment_date?: string;
  membership_end_date?: string;
  paid_until?: string;
  memberships?: VirtuagymMembershipRecord[];
}

interface VirtuagymMembershipRecord {
  active?: boolean;
  status?: string;
  name?: string;
  title?: string;
  membership_name?: string;
  end_date?: string;
  next_billing_date?: string;
  renewal_date?: string;
  paid_until?: string;
  contract_end_date?: string;
}

function normalizeYmd(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  if (trimmed === "") return undefined;
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const es = /^(\d{2})[/-](\d{2})[/-](\d{4})$/.exec(trimmed);
  if (es) return `${es[3]}-${es[2]}-${es[1]}`;
  return undefined;
}

function isFutureMadridYmd(ymd: string): boolean {
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Madrid",
  }).format(new Date());
  return ymd > today;
}

function extractMembershipRenewal(
  records: VirtuagymMembershipRecord[] | undefined,
): { renewalDate?: string; planLabel?: string } {
  if (!Array.isArray(records) || records.length === 0) return {};
  const sorted = [...records].sort((a, b) => {
    const aActive = a.active === true || a.status === "active" ? 1 : 0;
    const bActive = b.active === true || b.status === "active" ? 1 : 0;
    return bActive - aActive;
  });
  for (const rec of sorted) {
    const candidate =
      normalizeYmd(rec.next_billing_date) ??
      normalizeYmd(rec.renewal_date) ??
      normalizeYmd(rec.paid_until) ??
      normalizeYmd(rec.end_date) ??
      normalizeYmd(rec.contract_end_date);
    if (candidate && isFutureMadridYmd(candidate)) {
      const label = (rec.membership_name ?? rec.name ?? rec.title ?? "")
        .trim()
        .slice(0, 80);
      return { renewalDate: candidate, planLabel: label || undefined };
    }
  }
  return {};
}

/**
 * Busca de forma segura un socio por email exacto en Virtuagym y trata de leer
 * la fecha de renovación/vencimiento de su cuota activa.
 * Nunca expone datos sensibles (solo firstName, renewalDate y planLabel).
 */
export async function lookupVirtuagymMemberRenewal(
  email: string,
): Promise<VirtuagymRenewalLookup> {
  const creds = credentials();
  if (creds === null) {
    return { found: false };
  }

  const normalized = normalizeEmail(email);
  if (normalized === "") return { found: false };

  try {
    const url = `${endpoint("/member", creds)}&email=${encodeURIComponent(normalized)}`;
    const response = await fetch(url, {
      method: "GET",
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return { found: false };

    const body = (await response.json()) as {
      result?: VirtuagymMemberDetail[];
    };
    const member = body.result?.find(
      (m) => normalizeEmail(m.email ?? "") === normalized,
    );
    if (!member) return { found: false };

    const firstName = (member.firstname ?? member.first_name ?? "")
      .trim()
      .split(/\s+/)[0]
      ?.slice(0, 40);

    // 1) Comprobar si el propio objeto member ya incluye fechas o memberships.
    let { renewalDate, planLabel } = extractMembershipRenewal(
      member.memberships,
    );
    if (!renewalDate) {
      const direct =
        normalizeYmd(member.next_payment_date) ??
        normalizeYmd(member.renewal_date) ??
        normalizeYmd(member.paid_until) ??
        normalizeYmd(member.membership_end_date) ??
        normalizeYmd(member.end_date);
      if (direct && isFutureMadridYmd(direct)) {
        renewalDate = direct;
      }
    }

    // 2) Si no vino en /member y hay member_id, consultar endpoint de membresías del socio.
    if (!renewalDate && typeof member.member_id === "number") {
      const path = membershipPath(
        process.env.VIRTUAGYM_MEMBERSHIPS_LOOKUP_PATH ??
          "/member/{memberId}/memberships",
        member.member_id,
      );
      try {
        const mRes = await fetch(endpoint(path, creds), {
          method: "GET",
          signal: AbortSignal.timeout(4000),
        });
        if (mRes.ok) {
          const mBody = (await mRes.json()) as {
            result?: VirtuagymMembershipRecord[];
          };
          const extracted = extractMembershipRenewal(mBody.result);
          renewalDate = extracted.renewalDate;
          planLabel = extracted.planLabel ?? planLabel;
        }
      } catch {
        // Silencioso: si este endpoint no existe en v1, el socio elige su fecha a mano.
      }
    }

    return {
      found: true,
      firstName: firstName || undefined,
      renewalDate,
      planLabel,
    };
  } catch {
    return { found: false };
  }
}
