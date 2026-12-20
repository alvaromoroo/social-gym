import {
  COACHES,
  appendChatLog,
  getCoachMember,
  getCoachToken,
  getMemberCoach,
  getReplyDelayMinutes,
  isSubscriptionActive,
  replyToPending,
  saveCoachMember,
  type CoachMemberRecord,
  type WebChatMessage,
} from "./coach-store";
import { markWebSeen } from "./coach-notify";
import { verifyCoachToken } from "./coach-token";
import { getStripe, stripeConfigured } from "./stripe";

/**
 * Web chat channel for the Coach Online. The signed token generated after the
 * payment (see coach-token.ts) is the access key: it is exchanged once for an
 * httpOnly cookie, and every API call re-validates the cookie token.
 */

export const COACH_COOKIE = "sg_coach";
const COOKIE_MAX_AGE_S = 60 * 60 * 24 * 365;
const TOKEN_ID_PATTERN = /^sg_([a-f0-9]{24})_[a-f0-9]{24}$/;
const MAX_MESSAGE_CHARS = 2000;

export function webChatId(token: string): string | null {
  const match = TOKEN_ID_PATTERN.exec(token.trim());
  return match?.[1] !== undefined ? `web_${match[1]}` : null;
}

export function readCookieToken(request: Request): string {
  const header = request.headers.get("cookie") ?? "";
  for (const part of header.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === COACH_COOKIE) return decodeURIComponent(rest.join("="));
  }
  return "";
}

export function sessionCookie(token: string): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${COACH_COOKIE}=${encodeURIComponent(token)}; Path=/; Max-Age=${String(COOKIE_MAX_AGE_S)}; HttpOnly; SameSite=Lax${secure}`;
}

export type ActivateResult =
  | { ok: true; chatId: string }
  | { ok: false; error: string; status: number };

/** Validates the token (HMAC + Stripe) and creates the web member if needed. */
export async function activateWebMember(token: string): Promise<ActivateResult> {
  const chatId = webChatId(token);
  if (chatId === null || !verifyCoachToken(token)) {
    return { ok: false, error: "Enlace no válido", status: 401 };
  }

  const existing = await getCoachMember(chatId).catch(() => null);
  if (existing !== null) {
    return existing.status === "active"
      ? { ok: true, chatId }
      : { ok: false, error: "Suscripción inactiva", status: 402 };
  }

  const nowIso = new Date().toISOString();
  const base = {
    chatId,
    channel: "web" as const,
    status: "active" as const,
    activatedAt: nowIso,
    lastCheckInAt: nowIso,
    currentMonth: 1,
    lastPlanSentAt: nowIso,
    history: [],
    pendingMessages: [],
    chatLog: [],
  };

  // Preview / local only: lets the owner try the chat without a real payment.
  if (process.env.COACH_WEB_TEST_MODE === "1") {
    await saveCoachMember({
      ...base,
      sessionId: "test",
      customerId: "test",
      subscriptionId: "test",
      name: "Alumno de prueba",
      email: "",
      isTest: true,
    });
    return { ok: true, chatId };
  }

  const tokenRecord = await getCoachToken(token).catch(() => null);
  if (tokenRecord === null || !stripeConfigured()) {
    return {
      ok: false,
      error: "No hemos podido localizar tu suscripción todavía. Espera unos segundos y vuelve a pulsar el botón de la página de confirmación.",
      status: 404,
    };
  }

  try {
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
      return { ok: false, error: "Suscripción inactiva", status: 402 };
    }

    await saveCoachMember({
      ...base,
      sessionId: session.id,
      customerId:
        typeof session.customer === "string"
          ? session.customer
          : (session.customer?.id ?? tokenRecord.customerId),
      subscriptionId,
      name:
        session.customer_details?.name ??
        (tokenRecord.name !== "" ? tokenRecord.name : ""),
      email:
        session.customer_details?.email ??
        session.customer_email ??
        tokenRecord.email,
    });
    return { ok: true, chatId };
  } catch (error) {
    console.error("Web coach activation failed", error);
    return { ok: false, error: "No se ha podido verificar tu acceso", status: 500 };
  }
}

export type MemberLookup =
  | { ok: true; member: CoachMemberRecord }
  | { ok: false; error: string; status: number };

/** Resolves the member from the httpOnly cookie. */
export async function memberFromRequest(request: Request): Promise<MemberLookup> {
  const token = readCookieToken(request);
  const chatId = token === "" ? null : webChatId(token);
  if (chatId === null || !verifyCoachToken(token)) {
    return { ok: false, error: "No autorizado", status: 401 };
  }
  const member = await getCoachMember(chatId).catch(() => null);
  if (member === null || member.channel !== "web") {
    return { ok: false, error: "No autorizado", status: 401 };
  }
  if (member.status !== "active") {
    return { ok: false, error: "Suscripción inactiva", status: 402 };
  }
  return { ok: true, member };
}

export interface WebChatState {
  coach: {
    id: string;
    name: string;
    role: string;
    photo: string;
  } | null;
  messages: WebChatMessage[];
  /** True when the coach has unanswered client messages. */
  waiting: boolean;
  /** ms epoch when the coach will answer (null if nothing pending). */
  replyAt: number | null;
  delayMinutes: number;
}

export function toPublicState(member: CoachMemberRecord): WebChatState {
  const coach = getMemberCoach(member);
  const first = member.pendingMessages[0];
  const firstMs = first !== undefined ? Date.parse(first.receivedAt) : NaN;
  const delayMinutes = getReplyDelayMinutes();
  return {
    coach:
      coach === null
        ? null
        : {
            id: coach.id,
            name: coach.name,
            role: coach.role,
            photo: `/coach/${coach.id}.jpg`,
          },
    messages: (member.chatLog ?? []).slice(-200),
    waiting: first !== undefined,
    replyAt: Number.isFinite(firstMs) ? firstMs + delayMinutes * 60_000 : null,
    delayMinutes,
  };
}

/** Stores a client message; answers immediately when the delay is 0. */
export async function postWebMessage(
  member: CoachMemberRecord,
  rawText: string,
): Promise<CoachMemberRecord> {
  const text = rawText.trim().slice(0, MAX_MESSAGE_CHARS);
  if (text === "") return member;
  const nowIso = new Date().toISOString();
  appendChatLog(member, "user", text, nowIso);
  member.pendingMessages = [
    ...member.pendingMessages,
    { text, receivedAt: nowIso },
  ].slice(-10);
  await saveCoachMember(member);
  await markWebSeen(member.chatId);
  if (getReplyDelayMinutes() === 0) {
    await replyToPending(member);
  }
  return (await getCoachMember(member.chatId)) ?? member;
}

/** Answers on read when the delay already elapsed (cron runs every 10 min). */
export async function answerIfDue(
  member: CoachMemberRecord,
): Promise<CoachMemberRecord> {
  const first = member.pendingMessages[0];
  if (first === undefined) return member;
  const dueMs = Date.parse(first.receivedAt) + getReplyDelayMinutes() * 60_000;
  if (!Number.isFinite(dueMs) || Date.now() < dueMs) return member;
  await replyToPending(member);
  return (await getCoachMember(member.chatId)) ?? member;
}

export async function touchSeen(member: CoachMemberRecord): Promise<void> {
  await markWebSeen(member.chatId);
}

export { COACHES };
