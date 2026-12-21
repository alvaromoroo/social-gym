"use client";

import { useState, type FormEvent, type ReactElement } from "react";

import styles from "./Membresias.module.css";

export function PortalCta(): ReactElement {
  const [email, setEmail] = useState("");
  const [phoneLast4, setPhoneLast4] = useState("");
  const [notice, setNotice] = useState("");
  const [isSuccess, setIsSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setNotice("");
    setIsSuccess(false);
    setLoading(true);
    try {
      const response = await fetch("/api/portal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, phoneLast4 }),
      });
      const data = (await response.json()) as {
        url?: string;
        sent?: boolean;
        message?: string;
        error?: string;
      };
      if (data.url) {
        window.location.href = data.url;
        return;
      }
      if (data.sent && data.message) {
        setIsSuccess(true);
        setNotice(data.message);
        return;
      }
      setNotice(data.error ?? "No se ha podido abrir el portal.");
    } catch {
      setNotice("No se ha podido conectar con el portal. Inténtalo de nuevo.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className={`${styles.section} ${styles.sectionRule}`}>
      <div className={styles.portalCard}>
        <h2 className={styles.sectionTitle}>Ya eres socio</h2>
        <p className={styles.storeLead}>
          Gestiona tu tarjeta, recibos o la renovación de tu cuota desde el
          portal seguro de Stripe.
        </p>
        <form
          className={styles.portalForm}
          onSubmit={(event) => void onSubmit(event)}
        >
          <label className={styles.portalField}>
            <span className={styles.portalLabel}>Correo de la suscripción</span>
            <input
              className={styles.portalInput}
              type="email"
              required
              autoComplete="email"
              placeholder="tu@correo.com"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
              }}
            />
          </label>
          <label className={styles.portalField}>
            <span className={styles.portalLabel}>Últimos 4 dígitos tel.</span>
            <input
              className={styles.portalInput}
              type="text"
              inputMode="numeric"
              pattern="[0-9]{4}"
              maxLength={4}
              required
              placeholder="4821"
              value={phoneLast4}
              onChange={(event) => {
                setPhoneLast4(event.target.value.replace(/\D/g, "").slice(0, 4));
              }}
            />
          </label>
          <button
            className={styles.portalButton}
            type="submit"
            disabled={loading}
          >
            {loading ? "Verificando…" : "Abrir portal"}
          </button>
        </form>
        {notice !== "" ? (
          <p
            className={isSuccess ? styles.portalSuccess : styles.portalNotice}
            role={isSuccess ? "status" : "alert"}
          >
            {notice}
          </p>
        ) : null}
      </div>
    </section>
  );
}
