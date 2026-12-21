"use client";

import { useState, type ReactElement } from "react";

import {
  captureAttribution,
  newEventId,
  readAttribution,
} from "@/lib/attribution";
import type { CatalogProductId } from "@/lib/catalog";

import styles from "./Conversion.module.css";

export const MEMBER_PREFILL_STORAGE_KEY = "sg_member_prefill";

interface MemberPrefill {
  email?: string;
  name?: string;
  phone?: string;
}

function readMemberPrefill(): MemberPrefill {
  if (typeof window === "undefined") return {};
  const params = new URLSearchParams(window.location.search);
  const fromQuery: MemberPrefill = {
    email: params.get("email")?.trim() || undefined,
    name: params.get("name")?.trim() || undefined,
    phone: params.get("phone")?.trim() || undefined,
  };
  let fromStorage: MemberPrefill = {};
  try {
    const raw = window.sessionStorage.getItem(MEMBER_PREFILL_STORAGE_KEY);
    if (raw) {
      fromStorage = JSON.parse(raw) as MemberPrefill;
    }
  } catch {
    // Ignore storage errors
  }
  return {
    email: fromQuery.email ?? fromStorage.email,
    name: fromQuery.name ?? fromStorage.name,
    phone: fromQuery.phone ?? fromStorage.phone,
  };
}

export interface CheckoutButtonProps {
  productId: CatalogProductId;
  label: string;
  className?: string;
  previousSessionId?: string;
  value?: number;
  contentName?: string;
}

async function trackInitiate(
  eventId: string,
  productId: string,
  contentName: string | undefined,
  value: number | undefined,
): Promise<void> {
  const attribution = readAttribution();
  const pixel = (
    window as Window & {
      fbq?: (...args: unknown[]) => void;
    }
  ).fbq;
  pixel?.(
    "track",
    "InitiateCheckout",
    { currency: "EUR", value },
    { eventID: eventId },
  );

  try {
    await fetch("/api/meta/event", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        eventName: "InitiateCheckout",
        eventId,
        eventSourceUrl: window.location.href,
        fbp: attribution.fbp,
        fbc: attribution.fbc,
        contentId: productId,
        contentName,
        value,
      }),
    });
  } catch {
    // Tracking must never block checkout.
  }
}

export function CheckoutButton({
  productId,
  label,
  className,
  previousSessionId,
  value,
  contentName,
}: CheckoutButtonProps): ReactElement {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  async function start(): Promise<void> {
    setBusy(true);
    setNotice("");
    const attribution = captureAttribution();
    const prefill = readMemberPrefill();
    const eventId = newEventId();
    await trackInitiate(eventId, productId, contentName, value);

    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId,
          email: prefill.email,
          name: prefill.name,
          phone: prefill.phone,
          utm: {
            utm_source: attribution.utm_source,
            utm_medium: attribution.utm_medium,
            utm_campaign: attribution.utm_campaign,
            utm_content: attribution.utm_content,
            utm_term: attribution.utm_term,
          },
          fbclid: attribution.fbclid,
          fbp: attribution.fbp,
          fbc: attribution.fbc,
          eventId,
          previousSessionId,
        }),
      });
      const data = (await response.json()) as {
        url?: string;
        error?: string;
        preview?: boolean;
      };
      if (!response.ok || data.url === undefined) {
        setNotice(
          data.error ??
            "El pago no está disponible ahora. Escríbenos por WhatsApp.",
        );
        setBusy(false);
        return;
      }
      window.location.href = data.url;
    } catch {
      setNotice("No se ha podido iniciar el pago. Inténtalo de nuevo.");
      setBusy(false);
    }
  }

  return (
    <div>
      <button
        className={className ?? styles.cta}
        type="button"
        disabled={busy}
        onClick={() => {
          void start();
        }}
      >
        {busy ? "Abriendo pago…" : label}
      </button>
      {notice !== "" ? <p className={styles.preview}>{notice}</p> : null}
    </div>
  );
}
