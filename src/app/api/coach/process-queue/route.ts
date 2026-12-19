import { NextResponse } from "next/server";

import { processPendingCoachReplies } from "@/lib/coach-store";

export const runtime = "nodejs";

function isAuthorized(request: Request): boolean {
  const expected = process.env.COACH_CRON_SECRET ?? "";
  if (expected === "") return false;

  const authHeader = request.headers.get("authorization") ?? "";
  if (authHeader === `Bearer ${expected}`) return true;

  const url = new URL(request.url);
  return url.searchParams.get("secret") === expected;
}

export async function POST(request: Request): Promise<NextResponse> {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const summary = await processPendingCoachReplies();
    return NextResponse.json({ ok: true, ...summary });
  } catch (error) {
    console.error("Manual coach queue processing failed", error);
    return NextResponse.json(
      { error: "No se pudo procesar la cola" },
      { status: 500 },
    );
  }
}

export async function GET(request: Request): Promise<NextResponse> {
  return POST(request);
}
