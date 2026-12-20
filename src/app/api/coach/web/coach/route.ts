import { NextResponse } from "next/server";

import { applyCoachChoice, isCoachId } from "@/lib/coach-store";
import { memberFromRequest, toPublicState } from "@/lib/coach-web";
import { getCoachMember } from "@/lib/coach-store";

export const runtime = "nodejs";

export async function POST(request: Request): Promise<NextResponse> {
  const lookup = await memberFromRequest(request);
  if (!lookup.ok) {
    return NextResponse.json({ error: lookup.error }, { status: lookup.status });
  }

  let coachId = "";
  try {
    const body = (await request.json()) as { coachId?: unknown };
    coachId = typeof body.coachId === "string" ? body.coachId : "";
  } catch {
    return NextResponse.json({ error: "Solicitud no válida" }, { status: 400 });
  }
  if (!isCoachId(coachId)) {
    return NextResponse.json({ error: "Coach no válido" }, { status: 400 });
  }

  await applyCoachChoice(lookup.member, coachId);
  const member = (await getCoachMember(lookup.member.chatId)) ?? lookup.member;
  return NextResponse.json(toPublicState(member), {
    headers: { "Cache-Control": "no-store" },
  });
}
