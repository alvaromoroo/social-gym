import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Thin client for the WhatsApp Cloud API (Meta Graph API) plus helpers to
 * verify and parse webhook payloads. No secrets are logged.
 *
 * Env: WHATSAPP_ACCESS_TOKEN, WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_APP_SECRET,
 * WHATSAPP_VERIFY_TOKEN. WHATSAPP_GRAPH_BASE_URL overrides the Graph URL
 * (used by local mocks).
 */

/** Desde el 31/12/2026 el Coach Online de Social Gym usa solo Telegram. */
export const COACH_WHATSAPP_ENABLED: boolean = false;

const DEFAULT_GRAPH_BASE = "https://graph.facebook.com/v21.0";
const MAX_TEXT = 4000;

export const WHATSAPP_WINDOW_MS = 23.5 * 60 * 60 * 1000;

export type WhatsAppTemplateName = "checkin" | "plan" | "reply";

export const WHATSAPP_TEMPLATES: Record<WhatsAppTemplateName, string> = {
  checkin: process.env.WHATSAPP_TEMPLATE_CHECKIN ?? "coach_checkin_diario",
  plan: process.env.WHATSAPP_TEMPLATE_PLAN ?? "coach_plan_mensual",
  reply: process.env.WHATSAPP_TEMPLATE_REPLY ?? "coach_respuesta_pendiente",
};

function graphUrl(): string | null {
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID ?? "";
  if (phoneId === "") return null;
  const base = (
    process.env.WHATSAPP_GRAPH_BASE_URL ?? DEFAULT_GRAPH_BASE
  ).replace(/\/+$/, "");
  return `${base}/${phoneId}/messages`;
}

async function postGraph(payload: Record<string, unknown>): Promise<boolean> {
  if (!COACH_WHATSAPP_ENABLED) return false;
  const token = process.env.WHATSAPP_ACCESS_TOKEN ?? "";
  const url = graphUrl();
  if (token === "" || url === null) {
    console.warn("WhatsApp credentials not configured; skipping send");
    return false;
  }
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ messaging_product: "whatsapp", ...payload }),
    });
    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      console.error(
        "WhatsApp send failed",
        response.status,
        errText.slice(0, 400),
      );
      return false;
    }
    return true;
  } catch (error) {
    console.error("WhatsApp send error", error);
    return false;
  }
}

export function splitWhatsAppText(text: string, maxLen = MAX_TEXT): string[] {
  if (text.length <= maxLen) return [text];
  const chunks: string[] = [];
  let remaining = text;
  while (remaining.length > maxLen) {
    let cut = remaining.lastIndexOf("\n\n", maxLen);
    if (cut < maxLen * 0.4) cut = remaining.lastIndexOf("\n", maxLen);
    if (cut < maxLen * 0.4) cut = maxLen;
    chunks.push(remaining.slice(0, cut).trim());
    remaining = remaining.slice(cut).trim();
  }
  if (remaining !== "") chunks.push(remaining);
  return chunks;
}

/** Free-form text; only valid inside the 24 h customer-service window. */
export async function sendWhatsAppText(
  to: string,
  text: string,
): Promise<boolean> {
  for (const chunk of splitWhatsAppText(text)) {
    const ok = await postGraph({
      to,
      type: "text",
      text: { body: chunk, preview_url: false },
    });
    if (!ok) return false;
  }
  return true;
}

/** Approved template; the only way to write first outside the 24 h window. */
export async function sendWhatsAppTemplate(
  to: string,
  name: string,
  params: string[],
  language = "es",
): Promise<boolean> {
  return postGraph({
    to,
    type: "template",
    template: {
      name,
      language: { code: language },
      components:
        params.length > 0
          ? [
              {
                type: "body",
                parameters: params.map((text) => ({
                  type: "text",
                  text: text === "" ? "-" : text,
                })),
              },
            ]
          : [],
    },
  });
}

/** Validates X-Hub-Signature-256 (HMAC-SHA256 of the raw body with the app secret). */
export function verifyWhatsAppSignature(
  rawBody: string,
  header: string | null,
): boolean {
  const secret = process.env.WHATSAPP_APP_SECRET ?? "";
  if (secret === "" || header === null) return false;
  const provided = header.startsWith("sha256=") ? header.slice(7) : header;
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  const a = Buffer.from(provided, "hex");
  const b = Buffer.from(expected, "hex");
  if (a.length === 0 || a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export interface InboundWhatsAppMessage {
  id: string;
  from: string;
  name: string;
  /** "text" for normal messages, "button" for template quick-replies, otherwise the raw Meta type. */
  kind: "text" | "button" | "unsupported";
  text: string;
}

interface WhatsAppPayload {
  entry?: Array<{
    changes?: Array<{
      value?: {
        contacts?: Array<{ wa_id?: string; profile?: { name?: string } }>;
        messages?: Array<{
          id?: string;
          from?: string;
          type?: string;
          text?: { body?: string };
          button?: { text?: string; payload?: string };
          interactive?: {
            button_reply?: { title?: string };
            list_reply?: { title?: string };
          };
        }>;
      };
    }>;
  }>;
}

export function extractInboundMessages(
  payload: unknown,
): InboundWhatsAppMessage[] {
  const out: InboundWhatsAppMessage[] = [];
  const data = payload as WhatsAppPayload;
  for (const entry of data.entry ?? []) {
    for (const change of entry.changes ?? []) {
      const value = change.value;
      if (value === undefined) continue;
      const names = new Map<string, string>();
      for (const contact of value.contacts ?? []) {
        if (contact.wa_id !== undefined) {
          names.set(contact.wa_id, contact.profile?.name ?? "");
        }
      }
      for (const message of value.messages ?? []) {
        const from = (message.from ?? "").replace(/\D/g, "");
        const id = message.id ?? "";
        if (from === "" || id === "") continue;
        const name = names.get(message.from ?? "") ?? "";
        if (message.type === "text" && message.text?.body !== undefined) {
          out.push({ id, from, name, kind: "text", text: message.text.body });
        } else if (message.type === "button") {
          out.push({
            id,
            from,
            name,
            kind: "button",
            text: message.button?.text ?? message.button?.payload ?? "",
          });
        } else if (message.type === "interactive") {
          out.push({
            id,
            from,
            name,
            kind: "button",
            text:
              message.interactive?.button_reply?.title ??
              message.interactive?.list_reply?.title ??
              "",
          });
        } else {
          out.push({ id, from, name, kind: "unsupported", text: "" });
        }
      }
    }
  }
  return out;
}
