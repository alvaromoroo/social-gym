import { NextResponse } from "next/server";

import {
  COACH_CHANGE_REGEX,
  type CoachMemberRecord,
  answerCallbackQuery,
  applyCoachChoice,
  getCoachMember,
  isCoachId,
  removeMessageKeyboard,
  sendCoachChoicePrompt,
  getCoachToken,
  isSubscriptionActive,
  saveCoachMember,
  sendTelegramMessage,
} from "@/lib/coach-store";
import { verifyCoachToken } from "@/lib/coach-token";
import { getStripe, stripeConfigured } from "@/lib/stripe";

export const runtime = "nodejs";

interface TelegramUpdate {
  callback_query?: {
    id?: string;
    data?: string;
    message?: {
      message_id?: number;
      chat?: { id?: number };
    };
  };
  message?: {
    chat?: {
      id?: number;
      first_name?: string;
      last_name?: string;
    };
    text?: string;
  };
}

const WELCOME_INTRO =
  "¡Hola! Bienvenido a Coach Online Social Gym 💪 A partir de ahora trabajamos juntos por aquí: entrenamientos, progresiones, alimentación y cualquier duda sobre tu rutina o tu preparación HYROX.";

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

  const callback = update.callback_query;
  if (callback?.id !== undefined) {
    const cbChatRaw = callback.message?.chat?.id;
    const data = callback.data ?? "";
    if (cbChatRaw === undefined || !data.startsWith("coach:")) {
      await answerCallbackQuery(callback.id);
      return NextResponse.json({ ok: true });
    }
    const cbChatId = String(cbChatRaw);
    const choice = data.slice("coach:".length);
    try {
      const member = await getCoachMember(cbChatId);
      if (member === null || member.status !== "active" || !isCoachId(choice)) {
        await answerCallbackQuery(
          callback.id,
          "Activa tu Coach Online para elegir entrenador.",
        );
        return NextResponse.json({ ok: true });
      }
      await answerCallbackQuery(callback.id);
      if (callback.message?.message_id !== undefined) {
        await removeMessageKeyboard(cbChatId, callback.message.message_id);
      }
      await applyCoachChoice(member, choice);
    } catch (error) {
      console.error("Telegram coach choice failed", error);
      await answerCallbackQuery(callback.id);
    }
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
        if (existing.coachId === undefined) {
          await sendCoachChoicePrompt(existing, WELCOME_INTRO);
        } else {
          await sendTelegramMessage(
            chatId,
            "¡Hola de nuevo! Tu acceso a Coach Online Social Gym sigue activo. Escríbeme cómo van tus entrenamientos esta semana y lo revisamos.",
          );
        }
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

      const record: CoachMemberRecord = {
        ...(existing ?? {}),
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
      };
      await saveCoachMember(record);

      if (record.coachId === undefined) {
        await sendCoachChoicePrompt(record, WELCOME_INTRO);
      } else {
        await sendTelegramMessage(
          chatId,
          "¡Hola de nuevo! Tu acceso a Coach Online Social Gym sigue activo. Escríbeme cómo van tus entrenamientos esta semana y lo revisamos.",
        );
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

    if (COACH_CHANGE_REGEX.test(text)) {
      await sendCoachChoicePrompt(
        member,
        "Claro, puedes cambiar cuando quieras. Conservo todo lo que me has contado y tu progreso.",
      );
      return NextResponse.json({ ok: true });
    }

    member.pendingMessages = [
      ...member.pendingMessages,
      { text, receivedAt: new Date().toISOString() },
    ].slice(-10);

    // Existing clients without a chosen coach: ask once, on their next message.
    if (member.coachId === undefined && member.coachChoiceAsked !== true) {
      await saveCoachMember(member);
      await sendCoachChoicePrompt(
        member,
        "¡Hola! Ahora puedes elegir con quién prefieres entrenar. Tu mensaje lo tengo guardado y te respondo enseguida.",
      );
      return NextResponse.json({ ok: true });
    }

    await saveCoachMember(member);
  } catch (error) {
    console.error("Telegram message queueing failed", error);
  }

  return NextResponse.json({ ok: true });
}
