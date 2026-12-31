import { after, NextResponse } from "next/server";

import {
  buildGreeting,
  getCoachMember,
  getCoachToken,
  isSubscriptionActive,
  replyToPending,
  saveCoachMember,
  sendTelegramMessage,
  type CoachMemberRecord,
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

const INACTIVE_MESSAGE =
  "Hola, este canal es exclusivo para alumnos activos de Coach Online Social Gym. Si quieres activar o renovar tu seguimiento personalizado, puedes hacerlo aquí: https://socialgym.club/empezar";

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
        "Ese enlace de acceso no es válido. Entra desde el botón de tu página de confirmación o activa tu Coach Online en https://socialgym.club/empezar",
      );
      return NextResponse.json({ ok: true });
    }

    try {
      const tokenRecord = await getCoachToken(token);
      if (tokenRecord === null || !stripeConfigured()) {
        await sendTelegramMessage(
          chatId,
          "No hemos podido localizar tu suscripción todavía. Espera unos segundos y vuelve a pulsar el enlace desde la página de confirmación, o escríbenos a info@socialgym.club.",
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

      const record: CoachMemberRecord = {
        ...(existing ?? {}),
        chatId,
        channel: "telegram",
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
      };
      await saveCoachMember(record);

      for (const line of buildGreeting(record)) {
        await sendTelegramMessage(chatId, line);
      }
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

    // Sin cron: se responde solo cuando escribe el alumno, después de
    // confirmar la recepción a Telegram para evitar reintentos.
    after(async () => {
      try {
        const current = await getCoachMember(chatId);
        if (current === null || current.status !== "active") return;
        const active =
          current.isTest === true ||
          (await isSubscriptionActive(current.subscriptionId));
        if (!active) {
          current.status = "inactive";
          await saveCoachMember(current);
          await sendTelegramMessage(chatId, INACTIVE_MESSAGE);
          return;
        }
        for (let attempt = 0; attempt < 3; attempt += 1) {
          const latest = await getCoachMember(chatId);
          if (
            latest === null ||
            latest.status !== "active" ||
            latest.pendingMessages.length === 0
          ) {
            break;
          }
          const outcome = await replyToPending(latest);
          if (outcome !== "replied") break;
        }
      } catch (error) {
        console.error("Telegram reply failed", error);
      }
    });
  } catch (error) {
    console.error("Telegram message queueing failed", error);
  }

  return NextResponse.json({ ok: true });
}
