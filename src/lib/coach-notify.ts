import { getStore } from "./blob-store";

import type { CoachMemberRecord } from "./coach-store";
import { createCoachToken } from "./coach-token";

/**
 * Proactive notification hook for web chat members.
 *
 * The web chat has no push: when the coach writes while the client has the
 * chat closed (a reply after the delay, the weekly check-in or the monthly
 * plan) the only way to reach them is by email with a link back to the chat.
 *
 * STATUS: STUB. Nothing is sent yet. The sender address / provider (Resend,
 * Gmail, Hostinger Reach…) still has to be decided by the owner; see
 * docs/coach-web-chat.md. When that is decided, implement `sendChatEmail`
 * below and nothing else has to change: `deliverToMember` already calls
 * `notifyCoachWebMessage` for every coach message delivered to a web member.
 */

const SEEN_STORE = "coach-web-seen";

/** Last time the client had the web chat open (kept apart from the member record to avoid write races). */
export async function getWebLastSeen(chatId: string): Promise<number | null> {
  try {
    const raw = (await getStore(SEEN_STORE).get(chatId, { type: "text" })) as
      | string
      | null;
    const ms = raw === null ? NaN : Number(raw);
    return Number.isFinite(ms) ? ms : null;
  } catch {
    return null;
  }
}

export async function markWebSeen(chatId: string): Promise<void> {
  try {
    await getStore(SEEN_STORE).set(chatId, String(Date.now()));
  } catch (error) {
    console.error("markWebSeen failed", error);
  }
}

/** Minutes after which a client is considered away from the chat. */
const AWAY_AFTER_MS = 10 * 60_000;

export interface CoachNotification {
  to: string;
  subject: string;
  text: string;
  link: string;
}

/** Builds the email that would be sent. Pure, so it can be tested. */
export function buildChatEmail(
  member: CoachMemberRecord,
  baseUrl: string,
): CoachNotification | null {
  if (member.email === "") return null;
  let link = `${baseUrl}/coach`;
  try {
    link = `${baseUrl}/coach?t=${encodeURIComponent(createCoachToken(member.sessionId))}`;
  } catch {
    // No token secret configured: fall back to the plain chat URL.
  }
  const coachName = member.coachName ?? "tu entrenador";
  const first = member.name.trim().split(/\s+/)[0] ?? "";
  return {
    to: member.email,
    subject: `${coachName} te ha escrito`,
    text: [
      first !== "" ? `Hola ${first},` : "Hola,",
      "",
      `${coachName} te ha escrito en tu Coach Online de Social Gym. Entra en el chat para leerlo y contestar:`,
      link,
    ].join("\n"),
    link,
  };
}

/** TODO(sender): wire the real provider once the sender is decided. */
async function sendChatEmail(email: CoachNotification): Promise<boolean> {
  void email;
  return false;
}

/**
 * Called after a coach message is delivered to a web member. Does nothing if
 * the client had the chat open recently. Currently only builds the email and
 * logs that it would have been sent (no address or content is logged).
 */
export async function notifyCoachWebMessage(
  member: CoachMemberRecord,
): Promise<void> {
  const seenMs = await getWebLastSeen(member.chatId);
  if (seenMs !== null && Date.now() - seenMs < AWAY_AFTER_MS) return;

  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://socialgym.club";
  const email = buildChatEmail(member, baseUrl);
  if (email === null) return;
  console.info("coach-notify: email pending sender decision (not sent)");
  void sendChatEmail(email);
}
