"use client";

import { useEffect, useState, type ReactElement } from "react";

import { conversion } from "@/content/conversion";
import { whatsappHref } from "@/lib/whatsapp";

import { CheckoutButton } from "./CheckoutButton";
import styles from "./Conversion.module.css";

interface Order {
  paid: boolean;
  sessionId: string;
  productId?: string;
  productName: string;
  productType: string;
  amountTotal: number;
  email: string;
  customerId: string;
  upsellEligible: boolean;
  upsellCredit: number;
  digitalUnlocked: boolean;
  downloads: Array<{ id: string; label: string; href: string }>;
  coachTelegramUrl?: string;
}

export function ThanksClient({
  sessionId,
}: {
  sessionId: string;
}): ReactElement {
  const copy = conversion.thanks;
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState(sessionId === "" ? copy.missing : "");
  const [portalNotice, setPortalNotice] = useState("");

  useEffect(() => {
    if (sessionId === "") return;
    void fetch(
      `/api/checkout/session?session_id=${encodeURIComponent(sessionId)}`,
    )
      .then(async (response) => {
        const data = (await response.json()) as Order & { error?: string };
        if (!response.ok) {
          setError(data.error ?? copy.error);
          return;
        }
        setOrder(data);
      })
      .catch(() => {
        setError(copy.error);
      });
  }, [copy.error, sessionId]);

  async function openPortal(): Promise<void> {
    setPortalNotice("");
    const response = await fetch("/api/portal", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId }),
    });
    const data = (await response.json()) as { url?: string; error?: string };
    if (data.url) {
      window.location.href = data.url;
      return;
    }
    setPortalNotice(data.error ?? "No se ha podido abrir el portal.");
  }

  if (error !== "") {
    return (
      <div className={`${styles.shell} ${styles.hero}`}>
        <h1 className={styles.title}>No hemos podido confirmar el pago</h1>
        <p className={styles.lead}>{error}</p>
        <a className={styles.cta} href={whatsappHref()}>
          {copy.whatsapp}
        </a>
      </div>
    );
  }

  if (order === null) {
    return (
      <div className={`${styles.shell} ${styles.hero}`}>
        <p className={styles.lead}>{copy.loading}</p>
      </div>
    );
  }

  const digital = order.productType === "digital";
  const coach = order.productType === "coach";
  const hasSubscriptionPortal =
    order.productType === "membership" || order.productType === "coach";

  const title = coach
    ? copy.coachTitle
    : digital
      ? copy.digitalTitle
      : copy.gymTitle;
  const lead = coach
    ? copy.coachLead
    : digital
      ? copy.digitalLead
      : copy.gymLead;

  return (
    <div className={`${styles.shell} ${styles.hero}`}>
      <p className={styles.eyebrow}>Pedido confirmado</p>
      <h1 className={styles.title}>{title}</h1>
      <p className={styles.lead}>{lead}</p>
      <p className={styles.body}>
        {coach
          ? `${order.productName} · 1 día gratis · pasadas 24 h se cobra automáticamente 9,99 € el primer mes · después 29,99 €/mes`
          : `${order.productName} · ${order.amountTotal.toFixed(2).replace(".", ",")} €`}
      </p>

      {coach ? (
        <>
          <div className={styles.thanksCard}>
            {order.coachTelegramUrl ? (
              <a
                className={styles.cta}
                href={order.coachTelegramUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                {copy.coachCta}
              </a>
            ) : (
              <p className={styles.body}>
                Actualiza esta página en unos segundos para abrir tu chat con
                Marcos en Telegram. Si sigue sin aparecer, escríbenos a{" "}
                <a href="mailto:info@socialgym.club">info@socialgym.club</a>.
              </p>
            )}
            <ol className={styles.list}>
              {copy.coachSteps.map((step) => (
                <li key={step} className={styles.listItem}>
                  {step}
                </li>
              ))}
            </ol>
          </div>
          {order.downloads.length > 0 ? (
            <div className={styles.thanksCard}>
              <p className={styles.eyebrow}>
                Incluidos desde hoy con tu Coach Online (valorados en 49 €)
              </p>
              {order.downloads.map((file) => (
                <a key={file.id} className={styles.download} href={file.href}>
                  <span>{file.label}</span>
                  <span>Descargar</span>
                </a>
              ))}
            </div>
          ) : null}
        </>
      ) : digital ? (
        <div className={styles.thanksCard}>
          {order.downloads.map((file) => (
            <a key={file.id} className={styles.download} href={file.href}>
              <span>{file.label}</span>
              <span>Descargar</span>
            </a>
          ))}
        </div>
      ) : (
        <ol className={styles.list}>
          {copy.gymSteps.map((step) => (
            <li key={step} className={styles.listItem}>
              {step}
            </li>
          ))}
        </ol>
      )}

      {order.upsellEligible ? (
        <div className={styles.thanksCard}>
          <p className={styles.eyebrow}>{copy.upsellEyebrow}</p>
          <h2 className={styles.sectionTitle}>{copy.upsellTitle}</h2>
          <p className={styles.body}>
            {`${copy.upsellBody} Crédito: ${order.upsellCredit.toFixed(2).replace(".", ",")} €.`}
          </p>
          <CheckoutButton
            productId="mensual"
            label={copy.upsellCta}
            previousSessionId={order.sessionId}
            value={50}
            contentName="Cuota Mensual"
          />
        </div>
      ) : null}

      {hasSubscriptionPortal ? (
        <p>
          <button
            className={styles.cta}
            type="button"
            onClick={() => {
              void openPortal();
            }}
          >
            {copy.portal}
          </button>
          {portalNotice !== "" ? (
            <span className={styles.preview}>{portalNotice}</span>
          ) : null}
        </p>
      ) : null}

      <p>
        <a className={styles.cta} href={whatsappHref()}>
          {copy.whatsapp}
        </a>
      </p>
    </div>
  );
}
