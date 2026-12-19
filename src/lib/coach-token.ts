import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Generates and verifies compact HMAC-SHA256 activation tokens for
 * Telegram deep links (`https://t.me/<handle>?start=<token>`).
 *
 * Telegram limits the `start` parameter to 64 chars using [A-Za-z0-9_-].
 * Format: `sg_<24hex_id>_<24hex_sig>` (52 chars total), deterministic per
 * Stripe Checkout session id so refreshing /gracias yields the same link.
 */

const TOKEN_PATTERN = /^sg_([a-f0-9]{24})_([a-f0-9]{24})$/;

function tokenSecret(): string {
  const secret =
    process.env.COACH_TOKEN_SECRET ??
    process.env.STRIPE_SECRET_KEY ??
    "";
  if (secret === "") {
    throw new Error("COACH_TOKEN_SECRET or STRIPE_SECRET_KEY must be set");
  }
  return secret;
}

function hmacHex(secret: string, payload: string, bytes = 12): string {
  return createHmac("sha256", secret)
    .update(payload)
    .digest()
    .subarray(0, bytes)
    .toString("hex");
}

export function createCoachToken(sessionId: string): string {
  const secret = tokenSecret();
  const id = hmacHex(secret, `coach-id:${sessionId}`, 12);
  const sig = hmacHex(secret, `coach-sig:${id}`, 12);
  return `sg_${id}_${sig}`;
}

export function verifyCoachToken(token: string): boolean {
  const match = TOKEN_PATTERN.exec(token.trim());
  if (match === null) return false;
  const [, id, providedSig] = match;
  if (id === undefined || providedSig === undefined) return false;

  try {
    const expectedSig = hmacHex(tokenSecret(), `coach-sig:${id}`, 12);
    const a = Buffer.from(providedSig, "hex");
    const b = Buffer.from(expectedSig, "hex");
    if (a.length !== b.length) return false;
    return timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export function telegramCoachDeepLink(token: string): string {
  const username = (
    process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME ?? "SocialGymCoachBot"
  ).replace(/^@/, "");
  return `https://t.me/${username}?start=${encodeURIComponent(token)}`;
}
