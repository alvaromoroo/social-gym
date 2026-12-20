"use client";

import { useState, type ReactElement } from "react";

import { CheckoutButton } from "@/components/conversion/CheckoutButton";
import type { CatalogProductId } from "@/lib/catalog";

import styles from "./HomePay.module.css";

export interface PlanOption {
  id: CatalogProductId;
  /** Short label shown in the selector. */
  label: string;
  name: string;
  description: string;
  amountCents: number;
}

export interface PlanSelectorProps {
  options: readonly PlanOption[];
}

/** One 8-week PDF product, two variants at the same price: one button buys the chosen one. */
export function PlanSelector({
  options,
}: PlanSelectorProps): ReactElement | null {
  const [selectedId, setSelectedId] = useState<CatalogProductId | undefined>(
    options[0]?.id,
  );
  const selected = options.find((option) => option.id === selectedId);
  if (selected === undefined) return null;

  const euros = selected.amountCents / 100;

  return (
    <article className={styles.onlineCard}>
      <p className={styles.onlineBadge}>Descarga PDF inmediata</p>
      <h3>Plan de 8 semanas</h3>
      <div
        className={styles.planToggle}
        role="radiogroup"
        aria-label="Elige tu plan de 8 semanas"
      >
        {options.map((option) => {
          const active = option.id === selected.id;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={active}
              className={
                active
                  ? `${styles.planOption} ${styles.planOptionActive}`
                  : styles.planOption
              }
              onClick={() => {
                setSelectedId(option.id);
              }}
            >
              {option.label}
            </button>
          );
        })}
      </div>
      <p className={styles.onlinePrice}>{`${String(euros)}\u00a0€`}</p>
      <p className={styles.onlineDesc}>{selected.description}</p>
      <CheckoutButton
        productId={selected.id}
        label={`Comprar · ${String(euros)}\u00a0€`}
        className={styles.cardCta}
        value={euros}
        contentName={selected.name}
      />
    </article>
  );
}
