import { NextResponse } from "next/server";

import { sendMetaEvent, type MetaEventName } from "@/lib/meta-capi";

export const runtime = "nodejs";

const ALLOWED: ReadonlySet<string> = new Set([
  "PageView",
  "ViewContent",
  "InitiateCheckout",
]);

interface EventBody {
  eventName?: string;
  eventId?: string;
  eventSourceUrl?: string;
  email?: string;
  phone?: string;
  fbp?: string;
  fbc?: string;
  contentName?: string;
  contentId?: string;
  value?: number;
}

export async function POST(request: Request): Promise<NextResponse> {
  let body: EventBody;
  try {
    body = (await request.json()) as EventBody;
  } catch {
    return NextResponse.json({ error: "JSON no válido" }, { status: 400 });
  }

  const eventName = body.eventName ?? "";
  const eventId = body.eventId ?? "";
  if (!ALLOWED.has(eventName) || eventId === "") {
    return NextResponse.json({ error: "Evento no válido" }, { status: 400 });
  }

  const forwarded = request.headers.get("x-forwarded-for") ?? "";
  const clientIp = forwarded.split(",")[0]?.trim();

  await sendMetaEvent({
    eventName: eventName as MetaEventName,
    eventId,
    eventSourceUrl: body.eventSourceUrl,
    user: {
      email: body.email,
      phone: body.phone,
      clientIp,
      userAgent: request.headers.get("user-agent") ?? undefined,
      fbp: body.fbp,
      fbc: body.fbc,
    },
    custom:
      body.contentId === undefined
        ? undefined
        : {
            currency: "EUR",
            value: body.value,
            content_name: body.contentName,
            content_ids: [body.contentId],
            content_type: "product",
          },
  });

  return NextResponse.json({ ok: true });
}
