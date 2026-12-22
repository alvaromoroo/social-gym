"use client";

import { AgeGate, AGE_GATE_ERROR } from "./AgeGate";
import { useEffect, useState, type FormEvent, type ReactElement } from "react";
import { createPortal } from "react-dom";

import { Link } from "@/i18n/navigation";
import { formatEuros, type CatalogProduct } from "@/lib/catalog";

import styles from "./QuickCheckoutModal.module.css";

export interface CheckoutCustomerData {
  email: string;
  name?: string;
  phone?: string;
}

interface QuickCheckoutModalProps {
  open: boolean;
  product: CatalogProduct;
  initialEmail?: string;
  initialPhone?: string;
  onClose: () => void;
  onProceedCheckout: (customer: CheckoutCustomerData) => Promise<string | null>;
}

type TabMode = "existing" | "new";

function priceLabel(product: CatalogProduct): string {
  const formatted = formatEuros(product.amountCents);
  if (product.mode !== "subscription") return formatted;
  if (product.interval === "year") return `${formatted}/año`;
  const count = product.intervalCount ?? 1;
  if (count === 1) return `${formatted}/mes`;
  return `${formatted} / ${String(count)} meses`;
}

export function QuickCheckoutModal({
  open,
  product,
  initialEmail = "",
  initialPhone = "",
  onClose,
  onProceedCheckout,
}: QuickCheckoutModalProps): ReactElement | null {
  const [tab, setTab] = useState<TabMode>("existing");
  const [busy, setBusy] = useState(false);
  const [statusLabel, setStatusLabel] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Existing member state
  const [existingEmail, setExistingEmail] = useState(initialEmail);
  const [existingPhone, setExistingPhone] = useState(initialPhone);

  // New member state
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [newEmail, setNewEmail] = useState(initialEmail);
  const [dni, setDni] = useState("");
  const [phone, setPhone] = useState(initialPhone);
  const [street, setStreet] = useState("");
  const [zipCode, setZipCode] = useState("");
  const [city, setCity] = useState("Calahorra");
  const [socialHandle, setSocialHandle] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [isAdult, setIsAdult] = useState(false);
  const [ageError, setAgeError] = useState(false);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, busy, onClose]);

  if (!open || typeof document === "undefined") return null;

  function switchTab(next: TabMode): void {
    if (busy) return;
    setTab(next);
    setErrorMsg("");
    setFieldErrors({});
  }

  async function handleExistingSubmit(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (!isAdult) {
      setAgeError(true);
      setErrorMsg(AGE_GATE_ERROR);
      return;
    }
    const trimmedEmail = existingEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmedEmail)) {
      setFieldErrors({ existingEmail: "Introduce un correo electrónico válido." });
      return;
    }
    setFieldErrors({});
    setErrorMsg("");
    setBusy(true);
    setStatusLabel("Abriendo pago…");

    const err = await onProceedCheckout({
      email: trimmedEmail,
      phone: existingPhone.trim() || undefined,
    });
    if (err !== null) {
      setErrorMsg(err);
      setBusy(false);
      setStatusLabel("");
    }
  }

  async function handleNewSubmit(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (!isAdult) {
      setAgeError(true);
      setErrorMsg(AGE_GATE_ERROR);
      return;
    }
    setFieldErrors({});
    setErrorMsg("");
    setBusy(true);
    setStatusLabel("Creando tu cuenta…");

    try {
      const regRes = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName,
          lastName,
          email: newEmail,
          dni,
          phone,
          street,
          zipCode,
          city,
          socialHandle,
          acceptTerms,
        }),
      });
      const regData = (await regRes.json()) as {
        ok?: boolean;
        error?: string;
        errors?: Record<string, string>;
        member?: {
          fullName: string;
          email: string;
          phone: string;
        };
      };

      if (!regRes.ok || regData.ok !== true) {
        if (regData.errors) setFieldErrors(regData.errors);
        setErrorMsg(
          regData.error ?? "Revisa los campos marcados antes de continuar.",
        );
        setBusy(false);
        setStatusLabel("");
        return;
      }

      setStatusLabel("Cuenta creada · abriendo pago…");
      const memberEmail = regData.member?.email ?? newEmail.trim().toLowerCase();
      const memberName =
        regData.member?.fullName ?? `${firstName.trim()} ${lastName.trim()}`;
      const memberPhone = regData.member?.phone ?? phone.trim();

      const checkoutErr = await onProceedCheckout({
        email: memberEmail,
        name: memberName,
        phone: memberPhone || undefined,
      });
      if (checkoutErr !== null) {
        setErrorMsg(checkoutErr);
        setBusy(false);
        setStatusLabel("");
      }
    } catch {
      setErrorMsg("No hemos podido completar tu alta ahora mismo. Inténtalo de nuevo.");
      setBusy(false);
      setStatusLabel("");
    }
  }

  const content = (
    <div
      className={styles.backdrop}
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-checkout-title"
      >
        <button
          type="button"
          className={styles.closeBtn}
          aria-label="Cerrar"
          disabled={busy}
          onClick={onClose}
        >
          ×
        </button>

        <div className={styles.summary}>
          <p className={styles.summaryEyebrow}>Acceso directo · Social Gym</p>
          <div className={styles.summaryRow}>
            <h2 className={styles.summaryTitle} id="quick-checkout-title">
              {product.name}
            </h2>
            <span className={styles.summaryPrice}>{priceLabel(product)}</span>
          </div>
          <p className={styles.summaryPriceNote}>IVA incluido · pago seguro con Stripe</p>
        </div>

        <div className={styles.tabs} role="tablist" aria-label="Tipo de usuario">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "existing"}
            className={`${styles.tab} ${tab === "existing" ? styles.tabActive : ""}`}
            onClick={() => switchTab("existing")}
          >
            Ya tengo cuenta
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "new"}
            className={`${styles.tab} ${tab === "new" ? styles.tabActive : ""}`}
            onClick={() => switchTab("new")}
          >
            Soy nuevo
          </button>
        </div>

        {tab === "existing" ? (
          <form className={styles.form} onSubmit={(e) => { void handleExistingSubmit(e); }} noValidate>
            <p className={styles.panelLead}>
              Introduce el correo de tu ficha de socio para vincular tu pago al instante.
            </p>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="qc-existing-email">
                Email
              </label>
              <input
                id="qc-existing-email"
                type="email"
                autoComplete="email"
                required
                placeholder="tu@email.com"
                className={`${styles.input} ${fieldErrors.existingEmail ? styles.inputError : ""}`}
                value={existingEmail}
                onChange={(e) => setExistingEmail(e.target.value)}
              />
              {fieldErrors.existingEmail ? (
                <p className={styles.fieldError}>{fieldErrors.existingEmail}</p>
              ) : null}
            </div>

            {product.collectPhone ? (
              <div className={styles.field}>
                <label className={styles.label} htmlFor="qc-existing-phone">
                  Teléfono <span className={styles.optionalTag}>(opcional)</span>
                </label>
                <input
                  id="qc-existing-phone"
                  type="tel"
                  autoComplete="tel"
                  placeholder="600 000 000"
                  className={styles.input}
                  value={existingPhone}
                  onChange={(e) => setExistingPhone(e.target.value)}
                />
              </div>
            ) : null}

            <AgeGate
              checked={isAdult}
              error={ageError}
              onChange={(v) => {
                setIsAdult(v);
                if (v) {
                  setAgeError(false);
                  setErrorMsg("");
                }
              }}
            />

            {errorMsg !== "" ? <p className={styles.errorBanner}>{errorMsg}</p> : null}

            <button type="submit" className={styles.submitBtn} disabled={busy}>
              {busy ? statusLabel || "Abriendo pago…" : "Continuar al pago"}
            </button>
            <p className={styles.trustFoot}>
              Tarjeta, Apple Pay o Google Pay · Sin matrícula ni ataduras
            </p>
          </form>
        ) : (
          <form className={styles.form} onSubmit={(e) => { void handleNewSubmit(e); }} noValidate>
            <p className={styles.panelLead}>
              Creamos tu ficha de socio en 1 minuto, recibes tu guía de bienvenida gratis y pasas directo al pago.
            </p>

            <div className={styles.gridTwo}>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="qc-first-name">Nombre</label>
                <input
                  id="qc-first-name"
                  type="text"
                  autoComplete="given-name"
                  required
                  placeholder="Laura"
                  className={`${styles.input} ${fieldErrors.firstName ? styles.inputError : ""}`}
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                />
                {fieldErrors.firstName ? <p className={styles.fieldError}>{fieldErrors.firstName}</p> : null}
              </div>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="qc-last-name">Apellidos</label>
                <input
                  id="qc-last-name"
                  type="text"
                  autoComplete="family-name"
                  required
                  placeholder="Martínez López"
                  className={`${styles.input} ${fieldErrors.lastName ? styles.inputError : ""}`}
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                />
                {fieldErrors.lastName ? <p className={styles.fieldError}>{fieldErrors.lastName}</p> : null}
              </div>
            </div>

            <div className={styles.gridTwo}>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="qc-new-email">Email</label>
                <input
                  id="qc-new-email"
                  type="email"
                  autoComplete="email"
                  required
                  placeholder="tu@email.com"
                  className={`${styles.input} ${fieldErrors.email ? styles.inputError : ""}`}
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                />
                {fieldErrors.email ? <p className={styles.fieldError}>{fieldErrors.email}</p> : null}
              </div>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="qc-dni">DNI / NIE</label>
                <input
                  id="qc-dni"
                  type="text"
                  required
                  placeholder="12345678Z"
                  className={`${styles.input} ${fieldErrors.dni ? styles.inputError : ""}`}
                  value={dni}
                  onChange={(e) => setDni(e.target.value.toUpperCase())}
                />
                {fieldErrors.dni ? <p className={styles.fieldError}>{fieldErrors.dni}</p> : null}
              </div>
            </div>

            <div className={styles.gridTwo}>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="qc-phone">Teléfono</label>
                <input
                  id="qc-phone"
                  type="tel"
                  autoComplete="tel"
                  required
                  placeholder="600 000 000"
                  className={`${styles.input} ${fieldErrors.phone ? styles.inputError : ""}`}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
                {fieldErrors.phone ? <p className={styles.fieldError}>{fieldErrors.phone}</p> : null}
              </div>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="qc-street">Dirección</label>
                <input
                  id="qc-street"
                  type="text"
                  autoComplete="street-address"
                  required
                  placeholder="C/ Mayor 14, 2º A"
                  className={`${styles.input} ${fieldErrors.street ? styles.inputError : ""}`}
                  value={street}
                  onChange={(e) => setStreet(e.target.value)}
                />
                {fieldErrors.street ? <p className={styles.fieldError}>{fieldErrors.street}</p> : null}
              </div>
            </div>

            <div className={styles.gridTwo}>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="qc-zip">Código postal</label>
                <input
                  id="qc-zip"
                  type="text"
                  inputMode="numeric"
                  maxLength={5}
                  autoComplete="postal-code"
                  required
                  placeholder="26500"
                  className={`${styles.input} ${fieldErrors.zipCode ? styles.inputError : ""}`}
                  value={zipCode}
                  onChange={(e) => setZipCode(e.target.value.replace(/\D/g, "").slice(0, 5))}
                />
                {fieldErrors.zipCode ? <p className={styles.fieldError}>{fieldErrors.zipCode}</p> : null}
              </div>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="qc-city">Localidad</label>
                <input
                  id="qc-city"
                  type="text"
                  autoComplete="address-level2"
                  required
                  placeholder="Calahorra"
                  className={`${styles.input} ${fieldErrors.city ? styles.inputError : ""}`}
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                />
                {fieldErrors.city ? <p className={styles.fieldError}>{fieldErrors.city}</p> : null}
              </div>
            </div>

            <div className={styles.socialBox}>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="qc-social">
                  Instagram o TikTok{" "}
                  <span className={styles.optionalTag}>(opcional · recomendado)</span>
                </label>
                <input
                  id="qc-social"
                  type="text"
                  placeholder="@tuusuario"
                  className={styles.input}
                  value={socialHandle}
                  onChange={(e) => setSocialHandle(e.target.value)}
                />
              </div>
              <p className={styles.socialHint}>
                Entras en el sorteo mensual entre socios.
              </p>
            </div>

            <label className={styles.checkboxRow}>
              <input
                type="checkbox"
                checked={acceptTerms}
                onChange={(e) => setAcceptTerms(e.target.checked)}
              />
              <span>
                Acepto la{" "}
                <Link href="/privacidad" target="_blank">
                  política de privacidad
                </Link>{" "}
                y las normas del club.
              </span>
            </label>
            {fieldErrors.acceptTerms ? (
              <p className={styles.fieldError}>{fieldErrors.acceptTerms}</p>
            ) : null}

            <AgeGate
              checked={isAdult}
              error={ageError}
              onChange={(v) => {
                setIsAdult(v);
                if (v) {
                  setAgeError(false);
                  setErrorMsg("");
                }
              }}
            />

            {errorMsg !== "" ? <p className={styles.errorBanner}>{errorMsg}</p> : null}

            <button type="submit" className={styles.submitBtn} disabled={busy}>
              {busy ? statusLabel || "Procesando…" : "Registrarme y pagar"}
            </button>
            <p className={styles.trustFoot}>
              Pago seguro con Stripe · Alta al instante y acceso desde tu móvil
            </p>
          </form>
        )}
      </div>
    </div>
  );

  return createPortal(content, document.body);
}
