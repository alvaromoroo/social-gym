"use client";

import { useEffect, useState, type ReactElement } from "react";

import { CheckoutButton } from "@/components/conversion/CheckoutButton";
import type { CatalogProductId } from "@/lib/catalog";

import styles from "./HomePay.module.css";

export interface CoachStickyBarProps {
  productId: CatalogProductId;
  contentName: string;
  value: number;
}

/**
 * Mobile only: while the Coach card is on screen but its own price block is
 * not, a bottom bar keeps price + button visible (the card is too tall to stick).
 */
export function CoachStickyBar({
  productId,
  contentName,
  value,
}: CoachStickyBarProps): ReactElement {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const hero = document.getElementById("coach-online");
    const aside = document.getElementById("coach-precio");
    if (hero === null || aside === null) return;

    let heroOn = false;
    let asideOn = false;
    const update = (): void => {
      setVisible(heroOn && !asideOn);
    };
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.target === hero) heroOn = entry.isIntersecting;
        if (entry.target === aside) asideOn = entry.isIntersecting;
      }
      update();
    });
    observer.observe(hero);
    observer.observe(aside);
    return () => {
      observer.disconnect();
    };
  }, []);

  return (
    <div
      className={
        visible ? `${styles.coachBar} ${styles.coachBarOn}` : styles.coachBar
      }
      aria-hidden={!visible}
      inert={!visible}
    >
      <p className={styles.coachBarText}>
        <span>Prueba gratis</span>
        <strong>{"9,99\u00a0€ primer\u00a0mes"}</strong>
      </p>
      <CheckoutButton
        productId={productId}
        label="Empezar mi prueba gratis"
        className={styles.coachBarCta}
        value={value}
        contentName={contentName}
      />
    </div>
  );
}
