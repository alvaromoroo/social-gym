"use client";

import { useState, type FormEvent, type ReactElement } from "react";

import { MEMBER_PREFILL_STORAGE_KEY } from "@/components/conversion/CheckoutButton";
import { Link } from "@/i18n/navigation";

import styles from "./Alta.module.css";

interface FormState {
  firstName: string;
  lastName: string;
  email: string;
  dni: string;
  phone: string;
  street: string;
  zipCode: string;
  city: string;
  socialHandle: string;
  acceptTerms: boolean;
}

interface RegisterSuccess {
  mode: "live" | "demo";
  raffleEntered: boolean;
  welcomeEmailSent: boolean;
  giftUrl: string;
  giftDownloadUrl: string;
  member: {
    firstName: string;
    lastName: string;
    fullName: string;
    email: string;
    phone: string;
  };
}

const DNI_LETTERS = "TRWAGMYFPDXBNJZSQVHLCKE";

function validateClientDni(raw: string): boolean {
  const value = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (!/^([0-9]{8}|[XYZ][0-9]{7})[A-Z]$/.test(value)) return false;
  let numeric = value.slice(0, 8);
  if (value[0] === "X") numeric = "0" + value.slice(1, 8);
  else if (value[0] === "Y") numeric = "1" + value.slice(1, 8);
  else if (value[0] === "Z") numeric = "2" + value.slice(1, 8);
  const num = Number.parseInt(numeric, 10);
  return !Number.isNaN(num) && DNI_LETTERS[num % 23] === value[8];
}

export function AltaForm(): ReactElement {
  const [form, setForm] = useState<FormState>({
    firstName: "",
    lastName: "",
    email: "",
    dni: "",
    phone: "",
    street: "",
    zipCode: "",
    city: "",
    socialHandle: "",
    acceptTerms: false,
  });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState<RegisterSuccess | null>(null);

  function update<K extends keyof FormState>(key: K, value: FormState[K]): void {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (fieldErrors[key]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  }

  function validateLocal(): Record<string, string> {
    const errs: Record<string, string> = {};
    if (form.firstName.trim().length < 2) errs.firstName = "Introduce tu nombre.";
    if (form.lastName.trim().length < 2) errs.lastName = "Introduce tus apellidos.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim())) {
      errs.email = "Introduce un correo electrónico válido.";
    }
    if (!validateClientDni(form.dni)) {
      errs.dni = "Introduce un DNI o NIE válido (ej. 12345678Z o X1234567L).";
    }
    if (form.phone.replace(/\D/g, "").length < 9) {
      errs.phone = "Introduce un teléfono válido de al menos 9 dígitos.";
    }
    if (form.street.trim().length < 4) {
      errs.street = "Introduce tu dirección (calle y número).";
    }
    if (!/^\d{5}$/.test(form.zipCode.trim())) {
      errs.zipCode = "Introduce un código postal de 5 dígitos.";
    }
    if (form.city.trim().length < 2) {
      errs.city = "Introduce tu localidad.";
    }
    if (!form.acceptTerms) {
      errs.acceptTerms =
        "Debes aceptar la política de privacidad y las normas del club.";
    }
    return errs;
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setGeneralError("");
    const localErrors = validateLocal();
    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors);
      setGeneralError("Revisa los campos marcados antes de continuar.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        mode?: "live" | "demo";
        raffleEntered?: boolean;
        welcomeEmailSent?: boolean;
        giftUrl?: string;
        giftDownloadUrl?: string;
        member?: RegisterSuccess["member"];
        error?: string;
        errors?: Record<string, string>;
      };

      if (!response.ok || !data.ok || !data.member) {
        if (data.errors) setFieldErrors(data.errors);
        setGeneralError(
          data.error ?? "No se ha podido completar el alta. Inténtalo de nuevo.",
        );
        setSubmitting(false);
        return;
      }

      try {
        window.sessionStorage.setItem(
          MEMBER_PREFILL_STORAGE_KEY,
          JSON.stringify({
            email: data.member.email,
            name: data.member.fullName,
            phone: data.member.phone,
          }),
        );
      } catch {
        // Ignore storage errors
      }

      setDone({
        mode: data.mode ?? "live",
        raffleEntered: Boolean(data.raffleEntered),
        welcomeEmailSent: Boolean(data.welcomeEmailSent),
        giftUrl: data.giftUrl ?? "/bienvenida",
        giftDownloadUrl:
          data.giftDownloadUrl ?? "/regalos/guia-inicio-social-gym-14-dias.pdf",
        member: data.member,
      });
    } catch {
      setGeneralError(
        "Error de conexión al enviar tus datos. Inténtalo de nuevo.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (done !== null) {
    const query = {
      email: done.member.email,
      name: done.member.fullName,
      phone: done.member.phone,
    };

    return (
      <div className={styles.successCard} role="status" aria-live="polite">
        <span className={styles.successIcon} aria-hidden>
          ✓
        </span>
        <h2 className={styles.successTitle}>¡Alta completada!</h2>
        <p className={styles.successBody}>
          Bienvenido a Social Gym, <strong>{done.member.firstName}</strong>.
          Hemos registrado tu ficha de socio con el correo{" "}
          <strong>{done.member.email}</strong>. En unos minutos recibirás el
          acceso a la app del club para entrar con tu QR.
        </p>

        {done.raffleEntered ? (
          <div className={styles.raffleBadgeOk}>
            <span aria-hidden>★</span>
            <span>Participación confirmada en el sorteo mensual</span>
          </div>
        ) : null}

        {done.mode === "demo" ? (
          <p className={styles.demoNote}>
            Vista previa local: tus datos se han validado correctamente y se
            pre-rellenarán al elegir tu cuota o bono.
          </p>
        ) : null}

        <div className={styles.giftSuccessBox}>
          <span className={styles.giftPill}>Tu regalo de bienvenida</span>
          <h3 className={styles.giftSuccessTitle}>
            Guía de Inicio Social Gym · Tus Primeros 14 Días
          </h3>
          <p className={styles.giftSuccessCopy}>
            {done.welcomeEmailSent
              ? `Te la hemos enviado también a ${done.member.email}. Ya puedes abrirla o guardarla en tu móvil:`
              : "Ya tienes desbloqueadas las 3 rutinas para sala (incluido Mini-HYROX) y la guía práctica de alimentación:"}
          </p>
          <div className={styles.giftSuccessActions}>
            <Link className={styles.giftPrimaryBtn} href="/bienvenida">
              Abrir mi guía gratis
            </Link>
            <a
              className={styles.giftSecondaryBtn}
              href={done.giftDownloadUrl}
              download="Guia-Inicio-Social-Gym-14-Dias.pdf"
            >
              Guardar en tu móvil
            </a>
          </div>
        </div>

        <Link className={styles.nextBtn} href={{ pathname: "/empezar", query }}>
          Elegir mi cuota o bono
        </Link>
      </div>
    );
  }

  return (
    <div className={styles.card}>
      <form className={styles.form} onSubmit={(e) => void onSubmit(e)} noValidate>
        <p className={styles.sectionLabel}>Datos personales</p>

        <div className={styles.row}>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="alta-firstName">
              Nombre<span className={styles.req}>*</span>
            </label>
            <input
              id="alta-firstName"
              name="firstName"
              type="text"
              autoComplete="given-name"
              required
              className={styles.input + (fieldErrors.firstName ? " " + styles.inputError : "")}
              value={form.firstName}
              onChange={(e) => update("firstName", e.target.value)}
              placeholder="Ej. Laura"
            />
            {fieldErrors.firstName ? (
              <p className={styles.fieldError}>{fieldErrors.firstName}</p>
            ) : null}
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="alta-lastName">
              Apellidos<span className={styles.req}>*</span>
            </label>
            <input
              id="alta-lastName"
              name="lastName"
              type="text"
              autoComplete="family-name"
              required
              className={styles.input + (fieldErrors.lastName ? " " + styles.inputError : "")}
              value={form.lastName}
              onChange={(e) => update("lastName", e.target.value)}
              placeholder="Ej. García López"
            />
            {fieldErrors.lastName ? (
              <p className={styles.fieldError}>{fieldErrors.lastName}</p>
            ) : null}
          </div>
        </div>

        <div className={styles.row}>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="alta-email">
              Correo electrónico<span className={styles.req}>*</span>
            </label>
            <input
              id="alta-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              className={styles.input + (fieldErrors.email ? " " + styles.inputError : "")}
              value={form.email}
              onChange={(e) => update("email", e.target.value)}
              placeholder="tu@correo.com"
            />
            {fieldErrors.email ? (
              <p className={styles.fieldError}>{fieldErrors.email}</p>
            ) : null}
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="alta-phone">
              Teléfono<span className={styles.req}>*</span>
            </label>
            <input
              id="alta-phone"
              name="phone"
              type="tel"
              autoComplete="tel"
              required
              className={styles.input + (fieldErrors.phone ? " " + styles.inputError : "")}
              value={form.phone}
              onChange={(e) => update("phone", e.target.value)}
              placeholder="600 000 000"
            />
            {fieldErrors.phone ? (
              <p className={styles.fieldError}>{fieldErrors.phone}</p>
            ) : null}
          </div>
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="alta-dni">
            DNI / NIE<span className={styles.req}>*</span>
          </label>
          <input
            id="alta-dni"
            name="dni"
            type="text"
            required
            className={styles.input + (fieldErrors.dni ? " " + styles.inputError : "")}
            value={form.dni}
            onChange={(e) => update("dni", e.target.value.toUpperCase())}
            placeholder="12345678Z"
          />
          {fieldErrors.dni ? (
            <p className={styles.fieldError}>{fieldErrors.dni}</p>
          ) : null}
        </div>

        <p className={styles.sectionLabel}>Dirección</p>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="alta-street">
            Calle y número<span className={styles.req}>*</span>
          </label>
          <input
            id="alta-street"
            name="street"
            type="text"
            autoComplete="street-address"
            required
            className={styles.input + (fieldErrors.street ? " " + styles.inputError : "")}
            value={form.street}
            onChange={(e) => update("street", e.target.value)}
            placeholder="C/ Viacampo, 12"
          />
          {fieldErrors.street ? (
            <p className={styles.fieldError}>{fieldErrors.street}</p>
          ) : null}
        </div>

        <div className={styles.row}>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="alta-zipCode">
              Código postal<span className={styles.req}>*</span>
            </label>
            <input
              id="alta-zipCode"
              name="zipCode"
              type="text"
              inputMode="numeric"
              autoComplete="postal-code"
              maxLength={5}
              required
              className={styles.input + (fieldErrors.zipCode ? " " + styles.inputError : "")}
              value={form.zipCode}
              onChange={(e) => update("zipCode", e.target.value)}
              placeholder="26500"
            />
            {fieldErrors.zipCode ? (
              <p className={styles.fieldError}>{fieldErrors.zipCode}</p>
            ) : null}
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="alta-city">
              Localidad<span className={styles.req}>*</span>
            </label>
            <input
              id="alta-city"
              name="city"
              type="text"
              autoComplete="address-level2"
              required
              className={styles.input + (fieldErrors.city ? " " + styles.inputError : "")}
              value={form.city}
              onChange={(e) => update("city", e.target.value)}
              placeholder="Calahorra"
            />
            {fieldErrors.city ? (
              <p className={styles.fieldError}>{fieldErrors.city}</p>
            ) : null}
          </div>
        </div>

        <div className={styles.raffleBox}>
          <div className={styles.raffleHead}>
            <p className={styles.raffleTitle}>Sorteo mensual entre socios</p>
            <span className={styles.raffleTag}>Recomendado</span>
          </div>
          <p className={styles.raffleCopy}>
            Opcional, pero muy recomendado: añade tu Instagram o TikTok y entras
            automáticamente en el sorteo mensual de Social Gym.
          </p>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="alta-socialHandle">
              Instagram o TikTok (opcional)
            </label>
            <input
              id="alta-socialHandle"
              name="socialHandle"
              type="text"
              className={styles.input}
              value={form.socialHandle}
              onChange={(e) => update("socialHandle", e.target.value)}
              placeholder="@tuusuario"
            />
          </div>
        </div>

        <div className={styles.field}>
          <label className={styles.termsLabel}>
            <input
              type="checkbox"
              checked={form.acceptTerms}
              onChange={(e) => update("acceptTerms", e.target.checked)}
              required
            />
            <span>
              He leído y acepto la{" "}
              <Link href="/privacidad">política de privacidad</Link> y las
              normas internas del club Social Gym.
            </span>
          </label>
          {fieldErrors.acceptTerms ? (
            <p className={styles.fieldError}>{fieldErrors.acceptTerms}</p>
          ) : null}
        </div>

        {generalError !== "" ? (
          <p className={styles.formError} role="alert">
            {generalError}
          </p>
        ) : null}

        <button className={styles.submit} type="submit" disabled={submitting}>
          {submitting ? "Completando alta…" : "Completar mi alta"}
        </button>

        <p className={styles.footNote}>
          Después podrás elegir tu cuota mensual o bono y pagar en segundos.
        </p>
      </form>
    </div>
  );
}
