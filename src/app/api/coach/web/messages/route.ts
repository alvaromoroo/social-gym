import { NextResponse } from "next/server";

import {
  answerIfDue,
  memberFromRequest,
  postWebMessage,
  toPublicState,
  touchSeen,
} from "@/lib/coach-web";
import { COACH_CHANGE_REGEX } from "@/lib/coach-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(request: Request): Promise<NextResponse> {
  const lookup = await memberFromRequest(request);
  if (!lookup.ok) {
    return NextResponse.json(
      { error: lookup.error },
      { status: lookup.status, headers: NO_STORE },
    );
  }
  await touchSeen(lookup.member);
  const member = await answerIfDue(lookup.member);
  return NextResponse.json(toPublicState(member), { headers: NO_STORE });
}

export async function POST(request: Request): Promise<NextResponse> {
  const lookup = await memberFromRequest(request);
  if (!lookup.ok) {
    return NextResponse.json(
      { error: lookup.error },
      { status: lookup.status, headers: NO_STORE },
    );
  }

  let text = "";
  try {
    const body = (await request.json()) as { text?: unknown };
    text = typeof body.text === "string" ? body.text : "";
  } catch {
    return NextResponse.json({ error: "Solicitud no válida" }, { status: 400 });
  }
  if (text.trim() === "") {
    return NextResponse.json({ error: "Mensaje vacío" }, { status: 400 });
  }
  if (lookup.member.coachId === undefined) {
    return NextResponse.json(
      { error: "Elige primero a tu coach" },
      { status: 409 },
    );
  }

  if (COACH_CHANGE_REGEX.test(text)) {
    return NextResponse.json(
      { ...toPublicState(lookup.member), changeCoach: true },
      { headers: NO_STORE },
    );
  }

  const member = await postWebMessage(lookup.member, text);
  return NextResponse.json(toPublicState(member), { headers: NO_STORE });
}
