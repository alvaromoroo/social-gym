"use client";

import type { ReactElement } from "react";

import { usePathname } from "@/i18n/navigation";
import { whatsappHref } from "@/lib/whatsapp";

import styles from "./WhatsAppButton.module.css";

export function WhatsAppButton(): ReactElement | null {
  const pathname = usePathname();
  // The coach chat has its own full-height composer; the floating button would cover it.
  if (pathname === "/coach") return null;
  return (
    <a
      className={styles.button}
      href={whatsappHref()}
      target="_blank"
      rel="noopener noreferrer"
    >
      WhatsApp
    </a>
  );
}
