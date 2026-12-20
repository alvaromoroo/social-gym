import { after, NextResponse } from "next/server";

import { handleInboundMessage } from "@/lib/coach-whatsapp";
import {
  extractInboundMessages,
  verifyWhatsAppSignature,
} from "@/lib/whatsapp-cloud";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Meta webhook verification handshake (GET). */
export function GET(request: Request): Response {
  const params = new URL(request.url).searchParams;
  const expected = process.env.WHATSAPP_VERIFY_TOKEN ?? "";
  if (
    expected !== "" &&
    params.get("hub.mode") === "subscribe" &&
    params.get("hub.verify_token") === expected
  ) {
    return new Response(params.get("hub.challenge") ?? "", { status: 200 });
  }
  return new Response("Forbidden", { status: 403 });
}

/** Incoming messages (POST), authenticated with X-Hub-Signature-256. */
export async function POST(request: Request): Promise<NextResponse> {
  const raw = await request.text();
  if (!verifyWhatsAppSignature(raw, request.headers.get("x-hub-signature-256"))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    return NextResponse.json({ ok: true });
  }

  for (const message of extractInboundMessages(payload)) {
    // The message is stored before we answer Meta; the (slow) Gemini reply
    // for an immediate answer runs after the 200 so Meta never retries.
    const followUp = await handleInboundMessage(message);
    if (followUp !== null) after(followUp);
  }
  return NextResponse.json({ ok: true });
}
