"use client";

import { useState, type FormEvent, type ReactElement } from "react";

import styles from "./Membresias.module.css";

export function PortalCta(): ReactElement {
  const [email, setEmail] = useState("");
  const [notice, setNotice] = useState("");

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setNotice("");
    const response = await fetch("/api/portal", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const data = (await response.json()) as { url?: string; error?: string };
    if (data.url) {
      window.location.href = data.url;
      return;
    }
    setNotice(data.error ?? "No se ha podido abrir el portal.");
  }

  return (
    <section className={`${styles.section} ${styles.sectionRule}`}>
      <h2 className={styles.sectionTitle}>Ya eres socio</h2>
      <p className={styles.storeLead}>
        Gestiona la tarjeta o la renovación de tu cuota desde el portal seguro
        de Stripe.
      </p>
      <form onSubmit={(event) => void onSubmit(event)}>
        <label>
          Correo de la suscripción
          <input
            type="email"
            required
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
            }}
          />
        </label>
        <button className={styles.planAction} type="submit">
          Abrir portal
        </button>
      </form>
      {notice !== "" ? <p className={styles.footnote}>{notice}</p> : null}
    </section>
  );
}
