"use client";

import { AgeGate, AGE_GATE_ERROR } from "@/components/conversion/AgeGate";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
  type ReactElement,
} from "react";

import { BrandLogo } from "@/components/brand/BrandLogo";
import { GoogleRatingBadge } from "@/components/ui/GoogleRatingBadge";
import { site } from "@/content/site";
import { Link } from "@/i18n/navigation";
import {
  captureAttribution,
  newEventId,
  readAttribution,
} from "@/lib/attribution";
import { whatsappHref } from "@/lib/whatsapp";

import s from "./PrimeraVisita.module.css";

type GoalId = "empezar" | "musculo" | "grasa" | "hyrox";

interface GoalConfig {
  id: GoalId;
  label: string;
  shortSub: string;
  badge: string;
  headline: string;
  welcomeCopy: string;
  firstDaySuggestion: string;
  secondWeekGift: string;
  isHyrox?: boolean;
  accent: string;
  ring: string;
  border: string;
  surface: string;
  badgeBg: string;
  badgeInk: string;
}

const GOALS: readonly [GoalConfig, ...GoalConfig[]] = [
  {
    id: "empezar",
    label: "Empezar desde cero",
    shortSub: "A tu ritmo, acompañado",
    badge: "Bienvenida paso a paso",
    headline: "Te acompañamos desde la puerta para que te sientas en casa",
    welcomeCopy:
      "Si hace tiempo que no entrenas o es tu primer gimnasio, no entras solo: te recibimos por tu nombre, te enseñamos las zonas y te proponemos una sesión cómoda para que disfrutes desde el primer día.",
    firstDaySuggestion:
      "Recorrido cercano con el equipo + rutina suave de cuerpo completo sin prisas.",
    secondWeekGift:
      "Pilates, Entrenamiento Funcional o un 2º día de sala con nuestro apoyo.",
    accent: "#6E4BF0",
    ring: "rgba(110, 75, 240, 0.14)",
    border: "rgba(110, 75, 240, 0.28)",
    surface: "#FAF9FF",
    badgeBg: "rgba(110, 75, 240, 0.1)",
    badgeInk: "#6E4BF0",
  },
  {
    id: "musculo",
    label: "Ganar músculo",
    shortSub: "Fuerza y técnica",
    badge: "Zona de fuerza completa",
    headline: "Entrena con material de verdad y espacio para progresar",
    welcomeCopy:
      "Ven a probar nuestra zona de peso libre, racks, barras calibradas y máquinas de carga libre. Te presentamos al equipo y te ayudamos a ubicar todo para que saques una sesión redonda desde el minuto uno.",
    firstDaySuggestion:
      "Sesión completa en sala de fuerza y peso libre sin colas ni agobios.",
    secondWeekGift:
      "Un 2º día completo de fuerza o una clase de ATHX para testar tu potencia.",
    accent: "#111318",
    ring: "rgba(17, 19, 24, 0.1)",
    border: "#D0D4DD",
    surface: "#F8F9FB",
    badgeBg: "rgba(17, 19, 24, 0.08)",
    badgeInk: "#111318",
  },
  {
    id: "grasa",
    label: "Perder grasa",
    shortSub: "Energía y constancia",
    badge: "Ritmo sostenible",
    headline: "Muévete con ganas y descubre clases que enganchan de verdad",
    welcomeCopy:
      "Aquí no creemos en castigos ni rutinas imposibles: te recibimos con cercanía, combinamos sala y cardio a tu nivel y te invitamos a probar el ambiente de nuestras clases dirigidas.",
    firstDaySuggestion:
      "Sesión combinada de fuerza + zona metabólica adaptada a tu nivel actual.",
    secondWeekGift:
      "Clase dirigida a elegir de Spinning, HIIT o Entrenamiento Funcional.",
    accent: "#0F766E",
    ring: "rgba(15, 118, 110, 0.14)",
    border: "rgba(15, 118, 110, 0.28)",
    surface: "#F3FAF8",
    badgeBg: "rgba(15, 118, 110, 0.12)",
    badgeInk: "#0F766E",
  },
  {
    id: "hyrox",
    label: "Probar HYROX / Clases",
    shortSub: "Centro Oficial HYROX",
    badge: "Centro Oficial HYROX",
    headline: "Vive el ambiente de Centro Oficial HYROX y nuestras clases",
    welcomeCopy:
      "Prueba la pista y el material oficial de HYROX (trineos, SkiErg, remo y wall balls) o descubre nuestro Club de Lucha y clases en grupo. Te recibimos por tu nombre y adaptamos cada estación a tu nivel.",
    firstDaySuggestion:
      "Acceso libre a zona oficial HYROX, pista de trineos y sala completa.",
    secondWeekGift:
      "Clase oficial HYROX, Boxeo, BJJ o ATHX gratis la semana siguiente.",
    isHyrox: true,
    accent: "#FFED00",
    ring: "rgba(255, 237, 0, 0.25)",
    border: "#FFED00",
    surface: "#0B0C0E",
    badgeBg: "#FFED00",
    badgeInk: "#0B0C0E",
  },
];

interface ConfirmedOrder {
  paid: boolean;
  sessionId: string;
  name?: string;
  email?: string;
  memberGoal?: string;
  amountTotal?: number;
}

function findGoal(raw: string | undefined): GoalConfig {
  if (!raw) return GOALS[0];
  const lower = raw.toLowerCase();
  const match = GOALS.find(
    (g) => g.id === lower || g.label.toLowerCase() === lower,
  );
  return match ?? GOALS[0];
}

async function trackMetaCheckout(eventId: string): Promise<void> {
  const attribution = readAttribution();
  const pixel = (
    window as Window & { fbq?: (...args: unknown[]) => void }
  ).fbq;
  pixel?.(
    "track",
    "InitiateCheckout",
    {
      currency: "EUR",
      value: 2.99,
      content_name: "Pase 1ª visita · Social Gym (solo online)",
      content_ids: ["pase-primera-visita"],
    },
    { eventID: eventId },
  );
  try {
    await fetch("/api/meta/event", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        eventName: "InitiateCheckout",
        eventId,
        eventSourceUrl: window.location.href,
        fbp: attribution.fbp,
        fbc: attribution.fbc,
        contentId: "pase-primera-visita",
        contentName: "Pase 1ª visita · Social Gym (solo online)",
        value: 2.99,
      }),
    });
  } catch {
    // Tracking never blocks checkout
  }
}

export function PrimeraVisitaClient({
  ok,
  sessionId,
}: {
  ok: boolean;
  sessionId: string;
}): ReactElement {
  const [selectedGoalId, setSelectedGoalId] = useState<GoalId>("empezar");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [marketingConsent, setMarketingConsent] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const [confirmed, setConfirmed] = useState<ConfirmedOrder | null>(null);
  const [confirmError, setConfirmError] = useState("");
  const purchaseTracked = useRef(false);

  const activeGoal: GoalConfig = GOALS.find((g) => g.id === selectedGoalId) ?? GOALS[0];

  useEffect(() => {
    if (!ok || !sessionId) return;
    let cancelled = false;
    void fetch(
      "/api/checkout/session?session_id=" + encodeURIComponent(sessionId),
    )
      .then(async (res) => {
        const data = (await res.json()) as ConfirmedOrder & { error?: string };
        if (cancelled) return;
        if (!res.ok || !data.paid) {
          setConfirmError(
            data.error ?? "Estamos terminando de confirmar tu pase.",
          );
          return;
        }
        setConfirmed(data);
        if (!purchaseTracked.current) {
          purchaseTracked.current = true;
          const pixel = (
            window as Window & { fbq?: (...args: unknown[]) => void }
          ).fbq;
          pixel?.(
            "track",
            "Purchase",
            {
              currency: "EUR",
              value: data.amountTotal ?? 2.99,
              content_name: "Pase 1ª visita · Social Gym (solo online)",
              content_ids: ["pase-primera-visita"],
            },
            { eventID: data.sessionId },
          );
        }
      })
      .catch(() => {
        if (!cancelled) {
          setConfirmError(
            "Tu pago se ha procesado. Escríbenos por WhatsApp si necesitas ayuda con tu acceso.",
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [ok, sessionId]);

  const [isAdult, setIsAdult] = useState(false);
  const [ageError, setAgeError] = useState(false);

  async function handleSubmit(e: FormEvent): Promise<void> {
    e.preventDefault();
    setError("");
    if (!isAdult) {
      setAgeError(true);
      setError(AGE_GATE_ERROR);
      return;
    }
    const cleanName = name.trim();
    const cleanEmail = email.trim();
    const cleanPhone = phone.trim();

    if (!cleanName || !cleanEmail || !cleanPhone) {
      setError("Completa tu nombre, email y teléfono para preparar tu acceso.");
      return;
    }

    setBusy(true);
    try {
      const attribution = captureAttribution();
      const eventId = newEventId();
      await trackMetaCheckout(eventId);

      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: "pase-primera-visita",
          firstVisitPromo: true,
          name: cleanName,
          email: cleanEmail,
          phone: cleanPhone,
          goal: activeGoal.label,
          marketingConsent,
          successPath:
            "/primera-visita?ok=1&session_id={CHECKOUT_SESSION_ID}",
          cancelPath: "/primera-visita",
          utm: {
            utm_source: attribution.utm_source ?? "",
            utm_medium: attribution.utm_medium ?? "",
            utm_campaign: attribution.utm_campaign ?? "",
            utm_content: attribution.utm_content ?? "",
            utm_term: attribution.utm_term ?? "",
          },
          fbclid: attribution.fbclid,
          fbp: attribution.fbp,
          fbc: attribution.fbc,
          eventId,
        }),
      });

      const data = (await response.json()) as { url?: string; error?: string };
      if (!response.ok || !data.url) {
        setError(
          data.error ?? "No se ha podido iniciar el pago. Inténtalo de nuevo.",
        );
        setBusy(false);
        return;
      }

      window.location.href = data.url;
    } catch {
      setError("Error de conexión. Inténtalo de nuevo en unos segundos.");
      setBusy(false);
    }
  }

  const panelVars = {
    "--goal-accent": activeGoal.accent,
    "--goal-ring": activeGoal.ring,
    "--goal-border": activeGoal.border,
    "--goal-surface": activeGoal.surface,
    "--goal-badge-bg": activeGoal.badgeBg,
    "--goal-badge-ink": activeGoal.badgeInk,
  } as CSSProperties;

  if (ok) {
    const firstName = confirmed?.name?.trim().split(/\s+/)[0] ?? "";
    const goalInfo = findGoal(confirmed?.memberGoal);
    const waText = firstName
      ? "Hola, soy " +
        firstName +
        ". Acabo de reservar mi Pase 1ª visita (2,99 €) con objetivo \"" +
        goalInfo.label +
        "\". ¡Nos vemos pronto en Social Gym Fitness Club!"
      : "Hola, acabo de reservar mi Pase 1ª visita (2,99 €) online y quiero coordinar mi entrada en Social Gym Fitness Club.";

    return (
      <div className={s.page}>
        <div className={s.wrap}>
          <header className={s.topbar}>
            <Link href="/" className={s.brandLink}>
              <BrandLogo
                tone="on-light"
                size={32}
                priority
                className={s.brandLogo}
              />
              <span className={s.brandText}>Social Gym Fitness Club</span>
            </Link>
            <span className={s.location}>Calahorra · La Rioja</span>
          </header>

          <section className={s.hero}>
            <div className={s.successIcon} aria-hidden>
              ✓
            </div>
            <span className={s.pill}>Pase 1ª visita confirmado</span>
            <h1 className={s.h1}>
              {firstName
                ? "¡Bienvenido a casa, " + firstName + "!"
                : "¡Tu primera visita está lista!"}
            </h1>
            <p className={s.lead}>
              Ya tienes tu <strong>acceso con QR listo</strong> para entrenar un
              día completo en <strong>Social Gym Fitness Club</strong>. Cuando
              llegues, pregunta por nuestro equipo en recepción para darte la
              bienvenida en persona.
            </p>
            {confirmError ? <p className={s.error}>{confirmError}</p> : null}

            <div className={s.giftBox}>
              <p className={s.giftTitle}>
                Tu regalo para la semana siguiente ya está reservado
              </p>
              <p className={s.giftCopy}>
                En la app de Social Gym te espera{" "}
                <strong>1 día extra de sala o 1 clase dirigida gratis</strong>{" "}
                (HYROX, Boxeo, BJJ, Pilates, Spinning o ATHX) para volver la
                próxima semana.
                {confirmed?.memberGoal
                  ? " Para tu objetivo (" +
                    goalInfo.label +
                    ") te sugerimos: " +
                    goalInfo.secondWeekGift
                  : ""}
              </p>
            </div>

            <a
              className={s.cta}
              href={whatsappHref(waText)}
              target="_blank"
              rel="noopener noreferrer"
            >
              Avisarnos por WhatsApp cuándo vienes
            </a>

            <div className={s.actionRow}>
              <a
                className={s.secondaryBtn}
                href={site.app.appStore}
                target="_blank"
                rel="noopener noreferrer"
              >
                Abrir app (iPhone)
              </a>
              <a
                className={s.secondaryBtn}
                href={site.app.googlePlay}
                target="_blank"
                rel="noopener noreferrer"
              >
                Abrir app (Android)
              </a>
            </div>

            <p className={s.trust}>
              C. Viacampo, 12 bis · Calahorra · Abiertos los 365 días del año.
            </p>
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className={s.page}>
      <div className={s.wrap}>
        <header className={s.topbar}>
          <Link href="/" className={s.brandLink}>
            <BrandLogo
              tone="on-light"
              size={32}
              priority
              className={s.brandLogo}
            />
            <span className={s.brandText}>Social Gym Fitness Club</span>
          </Link>
          <span className={s.location}>Calahorra · La Rioja</span>
        </header>

        <section className={s.hero}>
          <span className={s.pill}>Exclusivo 1ª visita · Solo online</span>
          <h1 className={s.h1}>
            Ven a entrenar tu 1ª vez por{" "}
            <span className={s.priceHighlight}>2,99 €</span>
          </h1>
          <p className={s.lead}>
            Y te regalamos{" "}
            <strong>
              una 2ª visita o una clase dirigida para la semana siguiente
            </strong>
            , directamente en tu app.
          </p>
          <div className={s.heroMeta}>
            <GoogleRatingBadge size="sm" />
          </div>
        </section>

        <section className={s.card} aria-labelledby="goal-title">
          <p className={s.sectionEyebrow}>Personaliza tu bienvenida</p>
          <h2 className={s.sectionTitle} id="goal-title">
            ¿Qué te apetece probar en tu primera visita?
          </h2>

          <div className={s.goalGrid} role="radiogroup" aria-label="Objetivo">
            {GOALS.map((goal) => {
              const active = goal.id === activeGoal.id;
              const btnVars = {
                "--goal-accent": goal.accent,
                "--goal-ring": goal.ring,
              } as CSSProperties;
              const activeClass = active
                ? goal.isHyrox
                  ? s.goalBtnActiveHyrox
                  : s.goalBtnActiveLight
                : "";
              return (
                <button
                  key={goal.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  style={btnVars}
                  className={s.goalBtn + " " + activeClass}
                  onClick={() => setSelectedGoalId(goal.id)}
                >
                  <span className={s.goalBtnTitle}>{goal.label}</span>
                  <span className={s.goalBtnSub}>{goal.shortSub}</span>
                </button>
              );
            })}
          </div>

          <div
            style={panelVars}
            className={
              s.goalPanel + (activeGoal.isHyrox ? " " + s.goalPanelHyrox : "")
            }
          >
            <span className={s.goalBadge}>{activeGoal.badge}</span>
            <h3 className={s.goalHeadline}>{activeGoal.headline}</h3>
            <p className={s.goalCopy}>{activeGoal.welcomeCopy}</p>
            <div className={s.goalDetails}>
              <div className={s.goalDetailBox}>
                <span className={s.goalDetailLabel}>Tu 1ª visita (2,99 €)</span>
                <p className={s.goalDetailText}>
                  {activeGoal.firstDaySuggestion}
                </p>
              </div>
              <div className={s.goalDetailBox}>
                <span className={s.goalDetailLabel}>
                  Regalo semana siguiente
                </span>
                <p className={s.goalDetailText}>{activeGoal.secondWeekGift}</p>
              </div>
            </div>
          </div>
        </section>

        <section className={s.card} aria-labelledby="steps-title">
          <p className={s.sectionEyebrow}>Cómo funciona</p>
          <h2 className={s.sectionTitle} id="steps-title">
            Tres pasos sencillos, sin compromisos
          </h2>
          <ol className={s.steps}>
            <li>
              <span className={s.stepTitle}>Reserva en 30 s por 2,99 €</span>
              <p className={s.stepDesc}>
                Exclusivo online. Acceso de 1 día completo a sala de fuerza,
                zona funcional y Centro Oficial HYROX.
              </p>
            </li>
            <li>
              <span className={s.stepTitle}>Te recibimos por tu nombre</span>
              <p className={s.stepDesc}>
                Tienes tu QR listo para entrar y la bienvenida cercana de
                nuestro equipo para que disfrutes el club desde el primer
                minuto.
              </p>
            </li>
            <li>
              <span className={s.stepTitle}>
                La semana siguiente vuelves gratis
              </span>
              <p className={s.stepDesc}>
                En tu app se desbloquea 1 día extra de sala o 1 clase dirigida a
                elegir: HYROX, Boxeo, BJJ, Pilates, Spinning o ATHX.
              </p>
            </li>
          </ol>
        </section>

        <section className={s.card} id="reservar" aria-labelledby="form-title">
          <p className={s.sectionEyebrow}>Reserva tu pase</p>
          <h2 className={s.sectionTitle} id="form-title">
            Preparamos tu QR y tu bienvenida
          </h2>

          <form className={s.form} onSubmit={handleSubmit} noValidate>
            <div className={s.fieldGrid}>
              <label className={s.field}>
                Nombre
                <input
                  type="text"
                  name="name"
                  autoComplete="name"
                  required
                  placeholder="Tu nombre"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>

              <label className={s.field}>
                Teléfono (WhatsApp)
                <input
                  type="tel"
                  name="phone"
                  autoComplete="tel"
                  required
                  placeholder="600 000 000"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </label>
            </div>

            <div className={s.fieldGrid}>
              <label className={s.field}>
                Email
                <input
                  type="email"
                  name="email"
                  autoComplete="email"
                  required
                  placeholder="tu@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>

              <label className={s.field}>
                Objetivo
                <select
                  name="goal"
                  value={selectedGoalId}
                  onChange={(e) =>
                    setSelectedGoalId(e.target.value as GoalId)
                  }
                >
                  {GOALS.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className={s.checkboxRow}>
              <input
                type="checkbox"
                checked={marketingConsent}
                onChange={(e) => setMarketingConsent(e.target.checked)}
              />
              <span>
                Quiero recibir mi 2º día de regalo y novedades del club
              </span>
            </label>

            <div className={s.summaryRow}>
              <div className={s.summaryLabel}>
                Pase 1ª visita + 2º día o clase gratis
                <span className={s.summarySub}>
                  Pago único · Solo online · Exclusivo 1ª visita
                </span>
              </div>
              <span className={s.summaryPrice}>2,99 €</span>
            </div>

            <AgeGate
              checked={isAdult}
              error={ageError}
              onChange={(v) => {
                setIsAdult(v);
                if (v) {
                  setAgeError(false);
                  setError("");
                }
              }}
            />

            {error ? <p className={s.error}>{error}</p> : null}

            <button className={s.cta} type="submit" disabled={busy}>
              {busy
                ? "Abriendo pago seguro…"
                : "Reservar mi 1ª visita · 2,99 €"}
            </button>

            <p className={s.trust}>
              Pago seguro con tarjeta, Apple Pay o Google Pay · Sin cuotas
              ocultas ni renovaciones.
            </p>
          </form>
        </section>

        <footer className={s.footerNote}>
          <span>
            Social Gym Fitness Club · C. Viacampo, 12 bis, Calahorra
          </span>
          <nav className={s.footerLinks} aria-label="Legal">
            <Link href="/privacidad">Privacidad</Link>
            <Link href="/aviso-legal">Aviso legal</Link>
            <Link href="/cookies">Cookies</Link>
          </nav>
        </footer>
      </div>
    </div>
  );
}
