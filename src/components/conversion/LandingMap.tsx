"use client";

import { useState, type ReactElement } from "react";

import { useConsent } from "@/components/consent/useConsent";
import { site } from "@/content/site";

import styles from "./Conversion.module.css";

const SRC = `https://maps.google.com/maps?q=${String(site.address.lat)},${String(site.address.lng)}&z=16&output=embed`;

export function LandingMap({ title }: { title: string }): ReactElement {
  const consent = useConsent();
  const [opened, setOpened] = useState(false);
  const show = consent?.external === true || opened;

  if (!show) {
    return (
      <button
        className={styles.cta}
        type="button"
        onClick={() => {
          setOpened(true);
        }}
      >
        Ver el mapa
      </button>
    );
  }

  return (
    <iframe
      className={styles.map}
      src={SRC}
      title={title}
      loading="lazy"
      referrerPolicy="no-referrer-when-downgrade"
    />
  );
}
