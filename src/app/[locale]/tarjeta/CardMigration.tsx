"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";

import { GoogleRatingBadge } from "@/components/ui/GoogleRatingBadge";
import {
  addDaysYmd,
  calculateMonthlyProration,
  firstOfNextMonthYmd,
  formatSpanishDayMonth,
  madridTodayYmd,
} from "@/lib/migration";

import s from "./Tarjeta.module.css";

export interface PlanOption {
  id: string;
  name: string;
  amountCents: number;
  months: number;
}

interface LookupResponse {
  found: boolean;
  firstName?: string;
  renewalDate?: string;
  planLabel?: string;
}

const eur = (c: number) =>
  (c / 100).toLocaleString("es-ES", {
    minimumFractionDigits: c % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  }) + " €";

const per = (m: number) =>
  m === 1 ? "/mes" : m === 12 ? "/año" : `/${m} meses`;

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export function CardMigration({
  plans,
  ok,
  initialPlan,
  locale,
}: {
  plans: PlanOption[];
  ok: boolean;
  initialPlan: string;
  locale: string;
}) {
  const defaultFirst = useMemo(() => firstOfNextMonthYmd(), []);
  const minDate = useMemo(() => addDaysYmd(madridTodayYmd(), 1), []);
  const maxDate = useMemo(() => addDaysYmd(madridTodayYmd(), 365), []);

  const [planId, setPlanId] = useState(
    plans.some((p) => p.id === initialPlan) ? initialPlan : "mensual",
  );
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");

  // Fecha de renovación: auto-detectada por email o elegida manualmente
  const [dateMode, setDateMode] = useState<"first" | "custom">("first");
  const [customDate, setCustomDate] = useState(() => {
    // Sugerencia inicial práctica al pulsar «Vence otro día»: día 10 del mes siguiente
    const parts = defaultFirst.split("-");
    return `${parts[0]}-${parts[1]}-10`;
  });
  const [lookupState, setLookupState] = useState<
    "idle" | "loading" | "detected" | "found_no_date" | "not_found"
  >("idle");
  const [detectedFirstName, setDetectedFirstName] = useState<string | undefined>();
  const [detectedPlanLabel, setDetectedPlanLabel] = useState<string | undefined>();
  const [manualOverride, setManualOverride] = useState(false);
  const lastLookedUpEmail = useRef("");

  // Factura opcional
  const [needsInvoice, setNeedsInvoice] = useState(false);
  const [invoiceName, setInvoiceName] = useState("");
  const [invoiceTaxId, setInvoiceTaxId] = useState("");
  const [invoiceAddress, setInvoiceAddress] = useState("");
  const [invoicePostalCode, setInvoicePostalCode] = useState("");
  const [invoiceCity, setInvoiceCity] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const plan = plans.find((p) => p.id === planId) ?? plans[0]!;
  const effectiveRenewalYmd =
    dateMode === "custom" && customDate >= minDate && customDate <= maxDate
      ? customDate
      : defaultFirst;

  const proration = useMemo(
    () => calculateMonthlyProration(effectiveRenewalYmd, plan.amountCents),
    [effectiveRenewalYmd, plan.amountCents],
  );

  const renewalLabel = formatSpanishDayMonth(effectiveRenewalYmd);
  const nextFirstLabel = formatSpanishDayMonth(proration.nextFirstYmd);
  const isMonthly = plan.id === "mensual";

  async function runLookup(targetEmail: string, force = false) {
    const clean = targetEmail.trim().toLowerCase();
    if (!EMAIL_RE.test(clean)) return;
    if (!force && lastLookedUpEmail.current === clean) return;
    lastLookedUpEmail.current = clean;
    setLookupState("loading");
    try {
      const res = await fetch("/api/migrate-card/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: clean }),
      });
      if (!res.ok) {
        setLookupState("not_found");
        return;
      }
      const data = (await res.json()) as LookupResponse;
      if (data.found && data.renewalDate && data.renewalDate >= minDate) {
        setDetectedFirstName(data.firstName);
        setDetectedPlanLabel(data.planLabel);
        const day = Number(data.renewalDate.split("-")[2]);
        if (day === 1 && data.renewalDate === defaultFirst) {
          setDateMode("first");
        } else {
          setCustomDate(data.renewalDate);
          setDateMode("custom");
        }
        setManualOverride(false);
        setLookupState("detected");
      } else if (data.found) {
        setDetectedFirstName(data.firstName);
        setDetectedPlanLabel(data.planLabel);
        setLookupState("found_no_date");
      } else {
        setDetectedFirstName(undefined);
        setDetectedPlanLabel(undefined);
        setLookupState("not_found");
      }
    } catch {
      setLookupState("not_found");
    }
  }

  // Debounce suave al escribir un email válido
  useEffect(() => {
    const clean = email.trim().toLowerCase();
    if (!EMAIL_RE.test(clean)) {
      if (lookupState !== "idle") setLookupState("idle");
      return;
    }
    const t = window.setTimeout(() => {
      void runLookup(clean);
    }, 650);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [email]);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/migrate-card", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planId,
          name,
          email,
          phone,
          locale,
          renewalDate: effectiveRenewalYmd,
          needsInvoice,
          ...(needsInvoice
            ? {
                invoiceName,
                invoiceTaxId,
                invoiceAddress,
                invoicePostalCode,
                invoiceCity,
              }
            : {}),
        }),
      });
      const data = (await res.json()) as { url?: string; error?: string };
      if (data.url) {
        window.location.href = data.url;
        return;
      }
      setError(data.error ?? "No se pudo abrir el pago. Inténtalo de nuevo.");
    } catch {
      setError("Sin conexión. Inténtalo de nuevo.");
    }
    setLoading(false);
  }

  if (ok) {
    return (
      <main className={s.page}>
        <div className={s.wrap}>
          <p className={s.brand}>SOCIAL GYM · CALAHORRA</p>
          <div className={s.card}>
            <div className={s.check}>✓</div>
            <h1 className={s.h1}>¡Listo! Tu tarjeta ya está activada.</h1>
            <p className={s.sub}>
              Hoy no se te ha cobrado nada (0 €). Tu primer cobro entrará en la
              fecha programada y nosotros te damos de baja del recibo bancario
              para que nunca pagues doble.
            </p>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className={s.page}>
      <div className={s.wrap}>
        <p className={s.brand}>SOCIAL GYM · CALAHORRA</p>
        <span className={s.badge}>Pago mensual automático</span>
        <h1 className={s.h1}>Activa tu pago mensual con tarjeta</h1>
        <p className={s.sub}>
          Mantén tu cuota habitual de 50 €/mes (o elige trimestral, semestral o
          anual) y olvídate del recibo bancario. Tarjeta, Apple Pay o Google Pay.
        </p>

        <ol className={s.steps}>
          <li>
            <b>Hoy no pagas nada (0 €).</b> Este mes ya lo tienes pagado: hoy
            solo dejas tu tarjeta guardada de forma segura.
          </li>
          <li>
            <b>Primer cobro cuando te toque renovar.</b> Si ya renuevas el día
            1, tu cuota empieza el 1 del mes que viene. Si renuevas otro día, se
            ajusta solo la parte proporcional hasta el día 1 para unificar
            pagos sin cobrar ni un día de más.
          </li>
          <li>
            <b>Te quitamos del recibo bancario.</b> Damos de baja tu recibo
            anterior para que nunca pagues dos veces.
          </li>
        </ol>

        <div className={s.card}>
          <p className={s.label}>Seguimos mejorando Social Gym</p>
          <p className={s.small}>
            <b>Ampliación de la zona de máquinas y cardio</b>, zona HYROX
            funcional y zona Club de Lucha.
          </p>
        </div>

        <form className={s.card} onSubmit={submit}>
          <p className={s.label}>1. Elige tu cuota</p>
          <div className={s.plans} role="radiogroup" aria-label="Cuota">
            {plans.map((p) => (
              <button
                type="button"
                role="radio"
                aria-checked={p.id === planId}
                key={p.id}
                className={`${s.plan} ${p.id === planId ? s.planOn : ""}`}
                onClick={() => setPlanId(p.id)}
              >
                <span>
                  {p.name.replace("Cuota ", "")}
                  {p.id === "trimestral" ? (
                    <i className={s.tag}>Recomendada</i>
                  ) : null}
                </span>
                <b>
                  {eur(p.amountCents)}
                  {per(p.months)}
                </b>
              </button>
            ))}
          </div>

          <p className={s.label}>2. Tus datos y fecha de renovación</p>

          <label className={s.field}>
            Nombre y apellidos
            <input
              name="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              minLength={3}
              autoComplete="name"
              placeholder="Ej. Laura Martínez"
            />
          </label>

          <div className={s.field}>
            <label htmlFor="mc-email">
              Email (con el que estás dado de alta)
            </label>
            <div className={s.emailRow}>
              <input
                id="mc-email"
                name="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onBlur={() => void runLookup(email)}
                required
                autoComplete="email"
                placeholder="tu@email.com"
              />
              <button
                type="button"
                className={s.lookupBtn}
                disabled={lookupState === "loading" || !EMAIL_RE.test(email.trim())}
                onClick={() => void runLookup(email, true)}
              >
                {lookupState === "loading" ? "Buscando…" : "Comprobar fecha"}
              </button>
            </div>
          </div>

          {lookupState === "detected" && !manualOverride ? (
            <div className={s.detectedBox} role="status">
              <div>
                <b>
                  ✓ Hemos detectado tu cuota actual
                  {detectedPlanLabel ? ` (${detectedPlanLabel})` : ""}: vence el{" "}
                  {renewalLabel}.
                </b>
                <p>
                  {detectedFirstName ? `Hola ${detectedFirstName}, hemos ` : "Hemos "}
                  calculado abajo tu calendario exacto de cobros.
                </p>
              </div>
              <button
                type="button"
                className={s.linkBtn}
                onClick={() => setManualOverride(true)}
              >
                Cambiar fecha
              </button>
            </div>
          ) : (
            <div className={s.dateBlock}>
              {lookupState === "found_no_date" ? (
                <p className={s.helperNote}>
                  {detectedFirstName
                    ? `¡Hola, ${detectedFirstName}! Hemos encontrado tu ficha. `
                    : "Hemos encontrado tu ficha. "}
                  Indícanos qué día te vence tu cuota actual:
                </p>
              ) : (
                <p className={s.fieldCaption}>
                  ¿Qué día te vence tu cuota actual?
                </p>
              )}
              <div className={s.toggleRow} role="radiogroup" aria-label="Fecha de renovación">
                <button
                  type="button"
                  role="radio"
                  aria-checked={dateMode === "first"}
                  className={`${s.toggleBtn} ${dateMode === "first" ? s.toggleOn : ""}`}
                  onClick={() => setDateMode("first")}
                >
                  Renueva el día 1 ({formatSpanishDayMonth(defaultFirst)})
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={dateMode === "custom"}
                  className={`${s.toggleBtn} ${dateMode === "custom" ? s.toggleOn : ""}`}
                  onClick={() => setDateMode("custom")}
                >
                  Vence otro día
                </button>
              </div>

              {dateMode === "custom" ? (
                <label className={s.field}>
                  Fecha exacta en la que vence tu cuota actual
                  <input
                    type="date"
                    name="renewalDate"
                    value={customDate}
                    min={minDate}
                    max={maxDate}
                    onChange={(e) => setCustomDate(e.target.value)}
                    required
                  />
                </label>
              ) : null}
            </div>
          )}

          <label className={s.field}>
            Teléfono
            <input
              name="phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
              minLength={9}
              autoComplete="tel"
              placeholder="600 000 000"
            />
          </label>

          {/* Factura opcional */}
          <div className={s.invoiceBox}>
            <label className={s.checkboxRow}>
              <input
                type="checkbox"
                checked={needsInvoice}
                onChange={(e) => setNeedsInvoice(e.target.checked)}
              />
              <span>Necesito factura con mis datos fiscales</span>
            </label>

            {needsInvoice ? (
              <div className={s.invoiceFields}>
                <label className={s.field}>
                  Nombre o Razón social
                  <input
                    name="invoiceName"
                    value={invoiceName}
                    onChange={(e) => setInvoiceName(e.target.value)}
                    required={needsInvoice}
                    placeholder="Nombre completo o empresa S.L."
                  />
                </label>
                <label className={s.field}>
                  NIF / CIF / DNI
                  <input
                    name="invoiceTaxId"
                    value={invoiceTaxId}
                    onChange={(e) => setInvoiceTaxId(e.target.value)}
                    required={needsInvoice}
                    placeholder="Ej. 12345678Z o B12345678"
                  />
                </label>
                <label className={s.field}>
                  Dirección fiscal
                  <input
                    name="invoiceAddress"
                    value={invoiceAddress}
                    onChange={(e) => setInvoiceAddress(e.target.value)}
                    required={needsInvoice}
                    placeholder="Calle, número, piso"
                  />
                </label>
                <div className={s.twoCols}>
                  <label className={s.field}>
                    Código postal
                    <input
                      name="invoicePostalCode"
                      value={invoicePostalCode}
                      onChange={(e) => setInvoicePostalCode(e.target.value)}
                      required={needsInvoice}
                      placeholder="26500"
                    />
                  </label>
                  <label className={s.field}>
                    Ciudad
                    <input
                      name="invoiceCity"
                      value={invoiceCity}
                      onChange={(e) => setInvoiceCity(e.target.value)}
                      required={needsInvoice}
                      placeholder="Calahorra"
                    />
                  </label>
                </div>
              </div>
            ) : null}
          </div>

          {/* Resumen exacto y transparente de cobros en vivo */}
          <section className={s.breakdown} aria-live="polite">
            <p className={s.breakdownTitle}>Resumen exacto de tus cobros</p>

            {isMonthly && proration.isFirstOfMonth ? (
              <ul className={s.breakdownList}>
                <li>
                  <div className={s.bRow}>
                    <span className={s.bWhen}>Hoy</span>
                    <strong className={s.bAmtZero}>0 €</strong>
                  </div>
                  <p className={s.bDesc}>
                    Solo guardas tu tarjeta de forma segura; este mes ya lo
                    tienes pagado.
                  </p>
                </li>
                <li>
                  <div className={s.bRow}>
                    <span className={s.bWhen}>{renewalLabel}</span>
                    <strong className={s.bAmt}>{eur(plan.amountCents)}</strong>
                  </div>
                  <p className={s.bDesc}>Tu cuota mensual habitual.</p>
                </li>
                <li>
                  <div className={s.bRow}>
                    <span className={s.bWhen}>Cada día 1 siguiente</span>
                    <strong className={s.bAmt}>{eur(plan.amountCents)}</strong>
                  </div>
                  <p className={s.bDesc}>
                    Renovación automática el día 1 de cada mes.
                  </p>
                </li>
              </ul>
            ) : isMonthly && !proration.isFirstOfMonth ? (
              <ul className={s.breakdownList}>
                <li>
                  <div className={s.bRow}>
                    <span className={s.bWhen}>Hoy</span>
                    <strong className={s.bAmtZero}>0 €</strong>
                  </div>
                  <p className={s.bDesc}>
                    Solo guardas tu tarjeta; hasta el {renewalLabel} ya lo
                    tienes pagado.
                  </p>
                </li>
                <li className={s.bHighlight}>
                  <div className={s.bRow}>
                    <span className={s.bWhen}>{renewalLabel}</span>
                    <strong className={s.bAmt}>
                      {eur(proration.proratedCents)}
                    </strong>
                  </div>
                  <p className={s.bDesc}>
                    Solo los {proration.daysRemaining} días proporcionales del{" "}
                    {proration.dayOfMonth} al {proration.daysInMonth} de{" "}
                    {proration.monthName} (para unificar tu cuota al día 1 sin
                    pagar doble).
                  </p>
                </li>
                <li>
                  <div className={s.bRow}>
                    <span className={s.bWhen}>
                      {nextFirstLabel} y cada día 1
                    </span>
                    <strong className={s.bAmt}>{eur(plan.amountCents)}</strong>
                  </div>
                  <p className={s.bDesc}>
                    Tu cuota habitual unificada el día 1 de cada mes.
                  </p>
                </li>
              </ul>
            ) : (
              <ul className={s.breakdownList}>
                <li>
                  <div className={s.bRow}>
                    <span className={s.bWhen}>Hoy</span>
                    <strong className={s.bAmtZero}>0 €</strong>
                  </div>
                  <p className={s.bDesc}>
                    Solo guardas tu tarjeta; hasta el {renewalLabel} ya lo
                    tienes pagado.
                  </p>
                </li>
                <li>
                  <div className={s.bRow}>
                    <span className={s.bWhen}>{renewalLabel}</span>
                    <strong className={s.bAmt}>{eur(plan.amountCents)}</strong>
                  </div>
                  <p className={s.bDesc}>
                    Primer cobro de tu {plan.name.toLowerCase()} ({per(plan.months).replace("/", "cada ")}).
                  </p>
                </li>
                <li>
                  <div className={s.bRow}>
                    <span className={s.bWhen}>Renovación automática</span>
                    <strong className={s.bAmt}>
                      {eur(plan.amountCents)}
                      {per(plan.months)}
                    </strong>
                  </div>
                  <p className={s.bDesc}>
                    Se renueva automáticamente al finalizar cada periodo.
                  </p>
                </li>
              </ul>
            )}

            <p className={s.peace}>
              Nosotros te damos de baja del recibo bancario anterior. Nunca
              pagas doble ni un día de más. Cancelación en cualquier momento.
            </p>
          </section>

          {error ? <p className={s.error}>{error}</p> : null}

          <button className={s.cta} disabled={loading}>
            {loading ? "Abriendo pago seguro…" : "Activar pago con tarjeta"}
          </button>
          <p className={s.trust}>
            Pago seguro con Stripe (tarjeta, Apple Pay o Google Pay) · Sin
            ataduras · Cancela cuando quieras.
          </p>
        </form>

        <div className={s.reviews}>
          <GoogleRatingBadge />
        </div>
      </div>
    </main>
  );
}
