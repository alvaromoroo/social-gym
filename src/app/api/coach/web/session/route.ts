import { NextResponse } from "next/server";

import { activateWebMember, sessionCookie } from "@/lib/coach-web";

export const runtime = "nodejs";

export async function POST(request: Request): Promise<NextResponse> {
  let token = "";
  try {
    const body = (await request.json()) as { token?: unknown };
    token = typeof body.token === "string" ? body.token.trim() : "";
  } catch {
    return NextResponse.json({ error: "Solicitud no válida" }, { status: 400 });
  }
  if (token === "") {
    return NextResponse.json({ error: "Falta el enlace" }, { status: 400 });
  }

  const result = await activateWebMember(token);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  const response = NextResponse.json({ ok: true });
  response.headers.append("Set-Cookie", sessionCookie(token));
  return response;
}
