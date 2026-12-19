"use client";

import type { ReactElement } from "react";

import { whatsappHref } from "@/lib/whatsapp";

import styles from "./WhatsAppButton.module.css";

export function WhatsAppButton(): ReactElement {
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
