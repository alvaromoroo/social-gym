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
 * Floating bottom bar with price + button. It shows whenever the Coach price
 * card is not fully visible (below the fixed header) while the pricing
 * section is on screen: on mobile the card sits under a long list, on desktop
 * the sticky card leaves with its container.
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
    const section = document.getElementById("pagos");
    const nav = document.querySelector("header nav");
    if (hero === null || aside === null || section === null) return;

    let frame = 0;
    const measure = (): void => {
      frame = 0;
      const vh = window.innerHeight;
      const headerBottom = nav?.getBoundingClientRect().bottom ?? 0;
      const heroRect = hero.getBoundingClientRect();
      const asideRect = aside.getBoundingClientRect();
      const sectionRect = section.getBoundingClientRect();
      const asideFullyVisible =
        asideRect.top >= headerBottom - 1 && asideRect.bottom <= vh;
      const heroReached = heroRect.top < vh * 0.9;
      const sectionOn = sectionRect.bottom > vh * 0.6;
      setVisible(heroReached && sectionOn && !asideFullyVisible);
    };
    const schedule = (): void => {
      if (frame === 0) frame = window.requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      if (frame !== 0) window.cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (visible) root.setAttribute("data-coach-bar", "");
    else root.removeAttribute("data-coach-bar");
    return () => {
      root.removeAttribute("data-coach-bar");
    };
  }, [visible]);

  return (
    <div
      className={
        visible ? `${styles.coachBar} ${styles.coachBarOn}` : styles.coachBar
      }
      aria-hidden={!visible}
      inert={!visible}
    >
      <div className={styles.coachBarInner}>
        <p className={styles.coachBarText}>
          Prueba GRATIS · <s>{"9,99\u00a0€"}</s>{" "}
          <strong>{"0\u00a0€ hoy"}</strong>
        </p>
        <CheckoutButton
          productId={productId}
          label="Empezar mi prueba gratis"
          className={styles.coachBarCta}
          value={value}
          contentName={contentName}
        />
      </div>
    </div>
  );
}
