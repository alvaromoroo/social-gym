"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

import { useConsent } from "@/components/consent/useConsent";
import { captureAttribution, newEventId } from "@/lib/attribution";

const PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID ?? "";

interface PixelWindow {
  fbq?: (...args: unknown[]) => void;
  _fbq?: unknown;
}

function loadPixel(): void {
  const w = window as Window & PixelWindow;
  if (w.fbq) return;

  const fbq = function (...args: unknown[]) {
    (fbq as unknown as { queue: unknown[] }).queue.push(args);
  } as ((...args: unknown[]) => void) & {
    queue: unknown[];
    loaded: boolean;
    version: string;
  };
  fbq.queue = [];
  fbq.loaded = true;
  fbq.version = "2.0";
  w.fbq = fbq;
  w._fbq = fbq;

  const script = document.createElement("script");
  script.async = true;
  script.src = "https://connect.facebook.net/en_US/fbevents.js";
  document.head.appendChild(script);
  w.fbq("init", PIXEL_ID);
}

async function sendServer(
  eventName: "PageView" | "ViewContent",
  eventId: string,
): Promise<void> {
  const attribution = captureAttribution();
  try {
    await fetch("/api/meta/event", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        eventName,
        eventId,
        eventSourceUrl: window.location.href,
        fbp: attribution.fbp,
        fbc: attribution.fbc,
      }),
    });
  } catch {
    // Ignore tracking failures.
  }
}

export function MetaPixel(): null {
  const consent = useConsent();
  const pathname = usePathname();

  useEffect(() => {
    if (PIXEL_ID === "" || consent?.marketing !== true) return;
    loadPixel();
    const eventId = newEventId();
    const w = window as Window & PixelWindow;
    w.fbq?.("track", "PageView", {}, { eventID: eventId });
    void sendServer("PageView", eventId);

    const viewId = newEventId();
    w.fbq?.("track", "ViewContent", {}, { eventID: viewId });
    void sendServer("ViewContent", viewId);
  }, [consent?.marketing, pathname]);

  return null;
}
