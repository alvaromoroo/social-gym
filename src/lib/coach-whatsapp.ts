import { getStore } from "./blob-store";
import { tokenIdOf, validateCoachPurchase } from "./coach-access";
import {
  appendHistory,
  buildGreeting,
  flushQueuedOutbound,
  getCoachMember,
  getReplyDelayMinutes,
  replyToPending,
  saveCoachMember,
  type CoachMemberRecord,
} from "./coach-store";
import {
  sendWhatsAppText,
  type InboundWhatsAppMessage,
} from "./whatsapp-cloud";

/**
 * WhatsApp channel for the Coach Online. The client is linked to their
 * payment through the code in the wa.me link shown on /gracias (the signed
 * token of coach-token.ts): the first message «… Mi código: sg_…» activates
 * the conversation for that phone number.
 */

const LINKS_STORE = "coach-wa-links";
const MAX_IDS = 30;
const CODE_PATTERN = /sg_[a-f0-9]{24}_[a-f0-9]{24}/;

const INACTIVE_MESSAGE =
  "Hola, este chat es exclusivo para alumnos activos de Coach Online Social Gym. Si quieres activar tu seguimiento personalizado, puedes hacerlo aquí: https://socialgym.club/empezar";
const UNSUPPORTED_MESSAGE =
  "De momento solo puedo leer mensajes de texto. ¿Me lo cuentas por escrito?";

export function waChatId(phone: string): string {
  return `wa_${phone.replace(/\D/g, "")}`;
}

export function findLinkCode(text: string): string | null {
  return CODE_PATTERN.exec(text)?.[0] ?? null;
}

/** The wa.me link shown after payment (code prefilled). */
export function coachWhatsAppLink(token: string): string {
  const number = (
    process.env.NEXT_PUBLIC_WHATSAPP_COACH_NUMBER ?? "34699914131"
  ).replace(/\D/g, "");
  const text = `Hola Marcos, ya soy alumno de Coach Online. Mi código: ${token}`;
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}

async function linkCodeStore(): Promise<{
  get: (key: string) => Promise<string | null>;
  set: (key: string, value: string) => Promise<void>;
}> {
  const store = getStore(LINKS_STORE);
  return {
    get: (key) => store.get(key, { type: "text" }),
    set: (key, value) => store.set(key, value),
  };
}

async function linkMember(
  message: InboundWhatsAppMessage,
  code: string,
): Promise<void> {
  const phone = message.from;
  const chatId = waChatId(phone);
  const tokenId = tokenIdOf(code);
  if (tokenId === null) return;

  const links = await linkCodeStore();
  const linkedPhone = await links.get(tokenId);
  if (linkedPhone !== null && linkedPhone !== phone) {
    await sendWhatsAppText(
      phone,
      "Este código ya está vinculado a otro número de teléfono. Si necesitas cambiarlo, escríbenos y lo revisamos.",
    );
    return;
  }

  const nowIso = new Date().toISOString();
  const existing = await getCoachMember(chatId).catch(() => null);
  if (existing !== null && existing.status === "active") {
    existing.lastInboundAt = nowIso;
    existing.waMessageIds = [...(existing.waMessageIds ?? []), message.id].slice(-MAX_IDS);
    await saveCoachMember(existing);
    await sendWhatsAppText(
      phone,
      "¡Hola de nuevo! Tu acceso a Coach Online Social Gym sigue activo. Escríbeme cómo van tus entrenamientos esta semana y lo revisamos.",
    );
    return;
  }

  const purchase = await validateCoachPurchase(code);
  if (!purchase.ok) {
    await sendWhatsAppText(
      phone,
      purchase.status === 402
        ? INACTIVE_MESSAGE
        : "No hemos podido verificar tu código todavía. Espera un minuto y vuelve a enviarlo desde la página de confirmación de tu pago.",
    );
    return;
  }

  const member: CoachMemberRecord = {
    ...(existing ?? {
      activatedAt: nowIso,
      lastCheckInAt: nowIso,
      currentMonth: 1,
      lastPlanSentAt: nowIso,
      history: [],
      pendingMessages: [],
    }),
    ...purchase.fields,
    name:
      purchase.fields.name !== ""
        ? purchase.fields.name
        : (existing?.name ?? message.name),
    chatId,
    channel: "whatsapp",
    phone,
    status: "active",
    lastInboundAt: nowIso,
    waMessageIds: [message.id],
  };
  await links.set(tokenId, phone);

  const lines = buildGreeting(member);
  for (const line of lines) {
    if (!(await sendWhatsAppText(phone, line))) break;
  }
  appendHistory(member, [
    { role: "coach" as const, text: lines.join("\n\n"), at: nowIso },
  ]);
  await saveCoachMember(member);
}

/** Handles one inbound WhatsApp message. Never throws. */
export async function handleInboundMessage(
  message: InboundWhatsAppMessage,
): Promise<(() => Promise<void>) | null> {
  try {
    const code =
      message.kind === "text" ? findLinkCode(message.text) : null;
    if (code !== null) {
      await linkMember(message, code);
      return null;
    }

    const member = await getCoachMember(waChatId(message.from)).catch(
      () => null,
    );
    if (member === null || member.status !== "active") {
      await sendWhatsAppText(message.from, INACTIVE_MESSAGE);
      return null;
    }
    if (member.waMessageIds?.includes(message.id) === true) return null; // Meta retry

    member.lastInboundAt = new Date().toISOString();
    member.waMessageIds = [...(member.waMessageIds ?? []), message.id].slice(
      -MAX_IDS,
    );

    // The client answered: deliver anything held while the window was closed.
    const flushed = await flushQueuedOutbound(member);

    if (message.kind === "unsupported") {
      await saveCoachMember(member);
      await sendWhatsAppText(message.from, UNSUPPORTED_MESSAGE);
      return null;
    }

    const text = message.text.trim();
    // A template quick-reply («Ver mi plan») only needs the held text.
    if (text === "" || (message.kind === "button" && flushed > 0)) {
      await saveCoachMember(member);
      return null;
    }

    // First conversation with a new client: no waiting, Marcos answers now.
    const firstReply = member.lastRepliedAt === undefined;
    member.pendingMessages = [
      ...member.pendingMessages,
      { text, receivedAt: member.lastInboundAt },
    ].slice(-10);
    await saveCoachMember(member);

    // The message is already stored: if the reply below never runs (timeout,
    // crash) the cron answers it once COACH_REPLY_DELAY_MINUTES have passed.
    if (firstReply || getReplyDelayMinutes() === 0) {
      return async () => {
        try {
          await replyToPending(member);
        } catch (error) {
          console.error("WhatsApp immediate reply failed", error);
        }
      };
    }
    return null;
  } catch (error) {
    console.error("WhatsApp inbound handling failed", error);
    return null;
  }
}
