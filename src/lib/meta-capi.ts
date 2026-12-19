import { createHash } from "node:crypto";

/**
 * Server-side Meta Conversions API.
 *
 * Graceful when `META_CAPI_ACCESS_TOKEN` or the pixel id is unset: the call
 * is skipped so preview deploys keep working.
 */

export type MetaEventName =
  "PageView" | "ViewContent" | "InitiateCheckout" | "Purchase";

export interface MetaUserData {
  email?: string;
  phone?: string;
  firstName?: string;
  lastName?: string;
  clientIp?: string;
  userAgent?: string;
  fbp?: string;
  fbc?: string;
}

export interface MetaCustomData {
  currency?: string;
  value?: number;
  content_name?: string;
  content_ids?: string[];
  content_type?: string;
}

export interface MetaEventInput {
  eventName: MetaEventName;
  eventId: string;
  eventSourceUrl?: string;
  user?: MetaUserData;
  custom?: MetaCustomData;
}

function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function normalizePhone(phone: string): string {
  return phone.replace(/\D/g, "");
}

function normalizeName(name: string): string {
  return name.trim().toLowerCase();
}

function pixelId(): string {
  return (
    process.env.META_PIXEL_ID ?? process.env.NEXT_PUBLIC_META_PIXEL_ID ?? ""
  );
}

export function metaCapiConfigured(): boolean {
  return (process.env.META_CAPI_ACCESS_TOKEN ?? "") !== "" && pixelId() !== "";
}

export async function sendMetaEvent(input: MetaEventInput): Promise<void> {
  if (!metaCapiConfigured()) return;

  const token = process.env.META_CAPI_ACCESS_TOKEN ?? "";
  const user = input.user ?? {};
  const userData: Record<string, unknown> = {};

  if (user.email) userData["em"] = [sha256(normalizeEmail(user.email))];
  if (user.phone) userData["ph"] = [sha256(normalizePhone(user.phone))];
  if (user.firstName) userData["fn"] = [sha256(normalizeName(user.firstName))];
  if (user.lastName) userData["ln"] = [sha256(normalizeName(user.lastName))];
  if (user.clientIp) userData["client_ip_address"] = user.clientIp;
  if (user.userAgent) userData["client_user_agent"] = user.userAgent;
  if (user.fbp) userData["fbp"] = user.fbp;
  if (user.fbc) userData["fbc"] = user.fbc;

  const payload = {
    data: [
      {
        event_name: input.eventName,
        event_time: Math.floor(Date.now() / 1000),
        event_id: input.eventId,
        event_source_url: input.eventSourceUrl,
        action_source: "website",
        user_data: userData,
        custom_data: input.custom,
      },
    ],
  };

  const url = `https://graph.facebook.com/v21.0/${pixelId()}/events?access_token=${encodeURIComponent(token)}`;

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      console.error("Meta CAPI error", response.status, await response.text());
    }
  } catch (error) {
    console.error("Meta CAPI request failed", error);
  }
}
