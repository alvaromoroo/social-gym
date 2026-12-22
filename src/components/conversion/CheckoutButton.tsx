"use client";

import { useState, type ReactElement } from "react";
import { useLocale } from "next-intl";

import {
  captureAttribution,
  newEventId,
  readAttribution,
} from "@/lib/attribution";
import { getProduct, type CatalogProductId } from "@/lib/catalog";

import { AgeGate, AGE_GATE_ERROR } from "./AgeGate";
import styles from "./Conversion.module.css";
import {
  QuickCheckoutModal,
  type CheckoutCustomerData,
} from "./QuickCheckoutModal";

export const MEMBER_PREFILL_STORAGE_KEY = "sg_member_prefill";

interface MemberPrefill {
  email?: string;
  name?: string;
  phone?: string;
}

function readQueryPrefill(): MemberPrefill {
  if (typeof window === "undefined") return {};
  const params = new URLSearchParams(window.location.search);
  return {
    email: params.get("email")?.trim() || undefined,
    name: params.get("name")?.trim() || undefined,
    phone: params.get("phone")?.trim() || undefined,
  };
}

function readMemberPrefill(): MemberPrefill {
  if (typeof window === "undefined") return {};
  const fromQuery = readQueryPrefill();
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

function saveMemberPrefill(customer: CheckoutCustomerData): void {
  try {
    window.sessionStorage.setItem(
      MEMBER_PREFILL_STORAGE_KEY,
      JSON.stringify({
        email: customer.email,
        name: customer.name,
        phone: customer.phone,
      }),
    );
  } catch {
    // Ignore storage errors
  }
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
  const locale = useLocale();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [prefillHint, setPrefillHint] = useState<MemberPrefill>({});
  const [directMode, setDirectMode] = useState(false);
  const [isAdult, setIsAdult] = useState(false);
  const [ageError, setAgeError] = useState(false);

  const product = getProduct(productId);
  const isGymProduct =
    product?.type === "gym_pass" || product?.type === "membership";

  async function runCheckout(
    customer: MemberPrefill,
  ): Promise<string | null> {
    const attribution = captureAttribution();
    const eventId = newEventId();
    await trackInitiate(eventId, productId, contentName, value);

    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId,
          locale,
          email: customer.email,
          name: customer.name,
          phone: customer.phone,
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
        return (
          data.error ??
          "El pago no está disponible ahora. Escríbenos por WhatsApp."
        );
      }
      window.location.href = data.url;
      return null;
    } catch {
      return "No se ha podido iniciar el pago. Inténtalo de nuevo.";
    }
  }

  async function handleClick(): Promise<void> {
    const queryPrefill = readQueryPrefill();
    if (isGymProduct && product !== undefined && !queryPrefill.email) {
      setPrefillHint(readMemberPrefill());
      setNotice("");
      setModalOpen(true);
      return;
    }

    if (isGymProduct && !isAdult) {
      setDirectMode(true);
      setAgeError(directMode);
      setNotice(directMode ? AGE_GATE_ERROR : "");
      return;
    }

    setBusy(true);
    setNotice("");
    const err = await runCheckout(readMemberPrefill());
    if (err !== null) {
      setNotice(err);
      setBusy(false);
    }
  }

  return (
    <div>
      {isGymProduct && directMode ? (
        <AgeGate
          checked={isAdult}
          error={ageError}
          onChange={(v) => {
            setIsAdult(v);
            if (v) {
              setAgeError(false);
              setNotice("");
            }
          }}
        />
      ) : null}
      <button
        className={className ?? styles.cta}
        type="button"
        disabled={busy}
        onClick={() => {
          void handleClick();
        }}
      >
        {busy ? "Abriendo pago…" : label}
      </button>
      {notice !== "" ? <p className={styles.preview}>{notice}</p> : null}
      {product !== undefined && modalOpen ? (
        <QuickCheckoutModal
          open={modalOpen}
          product={product}
          initialEmail={prefillHint.email}
          initialPhone={prefillHint.phone}
          onClose={() => setModalOpen(false)}
          onProceedCheckout={async (customer) => {
            saveMemberPrefill(customer);
            return runCheckout(customer);
          }}
        />
      ) : null}
    </div>
  );
}
