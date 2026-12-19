import { NextResponse } from "next/server";

import {
  getCoachMember,
  getCoachToken,
  isSubscriptionActive,
  saveCoachMember,
  sendTelegramMessage,
} from "@/lib/coach-store";
import { verifyCoachToken } from "@/lib/coach-token";
import { getStripe, stripeConfigured } from "@/lib/stripe";

export const runtime = "nodejs";

interface TelegramUpdate {
  message?: {
    chat?: {
      id?: number;
      first_name?: string;
      last_name?: string;
    };
    text?: string;
  };
}

const WELCOME_MESSAGE = [
  "¡Hola! Bienvenido a Coach Online Social Gym.",
  "A partir de ahora trabajamos juntos por aquí: entrenamientos, progresiones, alimentación y cualquier duda que tengas sobre tu rutina o tu preparación HYROX.",
  "Para empezar a ajustarlo todo a ti, cuéntame en un mensaje:",
  "1. Tu objetivo principal (fuerza, perder grasa, preparar HYROX o mejorar forma general).",
  "2. Tu nivel actual y cuántos días a la semana puedes entrenar.",
  "3. Tu peso, altura y si tienes alguna molestia o lesión.",
  "En cuanto lo lea te preparo tus primeras pautas.",
].join("\n\n");

const INACTIVE_MESSAGE =
  "Hola, este canal es exclusivo para alumnos activos de Coach Online Social Gym. Si quieres activar o renovar tu seguimiento personalizado, puedes hacerlo aquí: https://socialgym.club/pagar";

export async function POST(request: Request): Promise<NextResponse> {
  const expectedSecret = process.env.TELEGRAM_WEBHOOK_SECRET ?? "";
  if (expectedSecret !== "") {
    const providedSecret =
      request.headers.get("x-telegram-bot-api-secret-token") ?? "";
    if (providedSecret !== expectedSecret) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  let update: TelegramUpdate;
  try {
    update = (await request.json()) as TelegramUpdate;
  } catch {
    return NextResponse.json({ ok: true });
  }

  const chatIdRaw = update.message?.chat?.id;
  const text = (update.message?.text ?? "").trim();
  if (chatIdRaw === undefined || text === "") {
    return NextResponse.json({ ok: true });
  }

  const chatId = String(chatIdRaw);
  const telegramName = [
    update.message?.chat?.first_name ?? "",
    update.message?.chat?.last_name ?? "",
  ]
    .join(" ")
    .trim();

  if (text.startsWith("/start")) {
    const parts = text.split(/\s+/);
    const token = parts[1] ?? "";

    if (token === "") {
      const existing = await getCoachMember(chatId).catch(() => null);
      if (existing?.status === "active") {
        await sendTelegramMessage(
          chatId,
          "¡Hola de nuevo! Tu acceso a Coach Online Social Gym sigue activo. Escríbeme cómo van tus entrenamientos esta semana y lo revisamos.",
        );
      } else {
        await sendTelegramMessage(chatId, INACTIVE_MESSAGE);
      }
      return NextResponse.json({ ok: true });
    }

    if (!verifyCoachToken(token)) {
      await sendTelegramMessage(
        chatId,
        "Ese enlace de acceso no es válido. Entra desde el botón de tu página de confirmación o activa tu Coach Online en https://socialgym.club/pagar",
      );
      return NextResponse.json({ ok: true });
    }

    try {
      const tokenRecord = await getCoachToken(token);
      if (tokenRecord === null || !stripeConfigured()) {
        await sendTelegramMessage(
          chatId,
          "No hemos podido localizar tu suscripción todavía. Espera unos segundos y vuelve a pulsar el enlace desde la página de confirmación, o escríbenos por WhatsApp.",
        );
        return NextResponse.json({ ok: true });
      }

      const stripe = getStripe();
      const session = await stripe.checkout.sessions.retrieve(
        tokenRecord.sessionId,
      );
      const paid =
        session.payment_status === "paid" || session.status === "complete";
      const productId = session.metadata?.["productId"] ?? "";
      const subscriptionId =
        typeof session.subscription === "string"
          ? session.subscription
          : (session.subscription?.id ?? tokenRecord.subscriptionId);

      const subActive =
        subscriptionId !== ""
          ? await isSubscriptionActive(subscriptionId)
          : false;

      if (!paid || productId !== "coach-online" || !subActive) {
        await sendTelegramMessage(chatId, INACTIVE_MESSAGE);
        return NextResponse.json({ ok: true });
      }

      const existing = await getCoachMember(chatId).catch(() => null);
      const nowIso = new Date().toISOString();

      await saveCoachMember({
        chatId,
        sessionId: session.id,
        customerId:
          typeof session.customer === "string"
            ? session.customer
            : (session.customer?.id ?? tokenRecord.customerId),
        subscriptionId,
        name:
          session.customer_details?.name ??
          (tokenRecord.name !== "" ? tokenRecord.name : telegramName),
        email:
          session.customer_details?.email ??
          session.customer_email ??
          tokenRecord.email,
        status: "active",
        activatedAt: existing?.activatedAt ?? nowIso,
        lastRepliedAt: existing?.lastRepliedAt,
        lastCheckInAt: existing?.lastCheckInAt ?? nowIso,
        currentMonth: existing?.currentMonth ?? 1,
        lastPlanSentAt: existing?.lastPlanSentAt ?? nowIso,
        history: existing?.history ?? [],
        pendingMessages: existing?.pendingMessages ?? [],
      });

      await sendTelegramMessage(chatId, WELCOME_MESSAGE);
    } catch (error) {
      console.error("Telegram /start activation failed", error);
      await sendTelegramMessage(
        chatId,
        "Ha habido un problema puntual activando tu acceso. Vuelve a pulsar el enlace en un minuto y quedará listo.",
      );
    }

    return NextResponse.json({ ok: true });
  }

  // Regular message from a user
  try {
    const member = await getCoachMember(chatId);
    if (member === null || member.status !== "active") {
      await sendTelegramMessage(chatId, INACTIVE_MESSAGE);
      return NextResponse.json({ ok: true });
    }

    member.pendingMessages = [
      ...member.pendingMessages,
      { text, receivedAt: new Date().toISOString() },
    ].slice(-10);

    await saveCoachMember(member);
  } catch (error) {
    console.error("Telegram message queueing failed", error);
  }

  return NextResponse.json({ ok: true });
}
