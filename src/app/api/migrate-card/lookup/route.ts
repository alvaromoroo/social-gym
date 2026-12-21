import { NextResponse } from "next/server";

import { lookupVirtuagymMemberRenewal } from "@/lib/virtuagym";

export const runtime = "nodejs";

interface LookupBody {
  email?: string;
}

export async function POST(request: Request): Promise<NextResponse> {
  let body: LookupBody;
  try {
    body = (await request.json()) as LookupBody;
  } catch {
    return NextResponse.json({ found: false }, { status: 400 });
  }

  const email = (body.email ?? "").trim().toLowerCase().slice(0, 200);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return NextResponse.json({ found: false }, { status: 400 });
  }

  const result = await lookupVirtuagymMemberRenewal(email);

  // Devolvemos estrictamente campos públicos de renovación (nunca DNI, teléfono, IBAN ni dirección).
  const safePayload: {
    found: boolean;
    firstName?: string;
    renewalDate?: string;
    planLabel?: string;
  } = {
    found: result.found,
  };
  if (result.firstName) safePayload.firstName = result.firstName;
  if (result.renewalDate) safePayload.renewalDate = result.renewalDate;
  if (result.planLabel) safePayload.planLabel = result.planLabel;

  return NextResponse.json(safePayload, {
    headers: { "Cache-Control": "no-store" },
  });
}
