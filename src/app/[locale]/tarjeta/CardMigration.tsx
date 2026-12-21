"use client";

import { useState, type FormEvent } from "react";

import s from "./Tarjeta.module.css";

export interface PlanOption { id: string; name: string; amountCents: number; months: number }

const GYM_PRICE_JAN = 55;
const eur = (c: number) => (c / 100).toLocaleString("es-ES", { minimumFractionDigits: c % 100 ? 2 : 0 }) + " €";
const per = (m: number) => (m === 1 ? "/mes" : m === 12 ? "/año" : `/${m} meses`);

function firstChargeLabel(): string {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  return "1 de " + d.toLocaleDateString("es-ES", { month: "long" });
}

export function CardMigration({ plans, ok, initialPlan, locale }: { plans: PlanOption[]; ok: boolean; initialPlan: string; locale: string }) {
  const [planId, setPlanId] = useState(plans.some((p) => p.id === initialPlan) ? initialPlan : "mensual");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const plan = plans.find((p) => p.id === planId) ?? plans[0]!;
  const monthly = plan.amountCents / 100 / plan.months;
  const yearlySaving = Math.round((GYM_PRICE_JAN - monthly) * 12);
  const first = firstChargeLabel();

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setLoading(true); setError("");
    try {
      const res = await fetch("/api/migrate-card", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId, name: f.get("name"), email: f.get("email"), phone: f.get("phone"), locale }),
      });
      const data = (await res.json()) as { url?: string; error?: string };
      if (data.url) { window.location.href = data.url; return; }
      setError(data.error ?? "No se pudo abrir el pago. Inténtalo de nuevo.");
    } catch { setError("Sin conexión. Inténtalo de nuevo."); }
    setLoading(false);
  }

  if (ok) {
    return (
      <main className={s.page}><div className={s.wrap}>
        <p className={s.brand}>SOCIAL GYM · CALAHORRA</p>
        <div className={s.card}>
          <div className={s.check}>✓</div>
          <h1 className={s.h1}>¡Listo! Tu tarjeta ya está activada.</h1>
          <p className={s.sub}>Hoy no se te ha cobrado nada y te damos de baja del recibo bancario a partir del día 1. Mantienes tu cuota en 50 €/mes.</p>
        </div>
      </div></main>
    );
  }

  return (
    <main className={s.page}><div className={s.wrap}>
      <p className={s.brand}>SOCIAL GYM · CALAHORRA</p>
      <span className={s.badge}>Solo pagando con tarjeta en la web</span>
      <h1 className={s.h1}>Mantén tu cuota en 50 €/mes</h1>
      <p className={s.sub}>En enero la cuota en recepción pasa a 55 €/mes. Actualiza tu cuota a tarjeta automática y sigue pagando 50 €.</p>
      <p className={s.zero}>0 € hoy · Tu primer cobro con tarjeta será el día 1 del próximo mes para que no pagues doble.</p>

      <div className={s.compare}>
        <div className={s.cmpBox}><span>Pago en el gym (enero)</span><strong className={s.strike}>55 €/mes</strong></div>
        <div className={`${s.cmpBox} ${s.cmpWin}`}><span>Suscripción con tarjeta en la web</span><strong>50 €/mes</strong><em>Ahorras 60 €/año</em></div>
      </div>

      <div className={s.card}>
        <p className={s.label}>Por qué sube en recepción</p>
        <p className={s.small}>Ampliamos el gimnasio: <b>nueva zona de máquinas</b>, <b>nueva zona de cardio</b>, zona HYROX funcional y zona Club de Lucha.</p>
      </div>

      <form className={s.card} onSubmit={submit}>
        <p className={s.label}>Elige tu cuota</p>
        <div className={s.plans} role="radiogroup">
          {plans.map((p) => (
            <button type="button" role="radio" aria-checked={p.id === planId} key={p.id}
              className={`${s.plan} ${p.id === planId ? s.planOn : ""}`} onClick={() => setPlanId(p.id)}>
              <span>{p.name.replace("Cuota ", "")}{p.id === "mensual" ? <i className={s.tag}>Recomendada</i> : null}</span>
              <b>{eur(p.amountCents)}{per(p.months)}</b>
            </button>
          ))}
        </div>
        <div className={s.summary}>
          <div><span>{plan.name}</span><b>{eur(plan.amountCents)}{per(plan.months)}</b></div>
          <div><span>Hoy pagas</span><b>0 €</b></div>
          <div><span>Primer cobro</span><b>{first}</b></div>
          {yearlySaving > 0 ? <div><span>Frente a 55 €/mes en recepción</span><b className={s.save}>Ahorras {yearlySaving} €/año</b></div> : null}
        </div>
        <label className={s.field}>Nombre y apellidos<input name="name" required minLength={3} autoComplete="name" /></label>
        <label className={s.field}>Email (con el que estás dado de alta)<input name="email" type="email" required autoComplete="email" /></label>
        <label className={s.field}>Teléfono<input name="phone" type="tel" required minLength={9} autoComplete="tel" /></label>
        {error ? <p className={s.error}>{error}</p> : null}
        <button className={s.cta} disabled={loading}>{loading ? "Abriendo pago seguro…" : "Activar pago con tarjeta"}</button>
        <p className={s.trust}>Pago seguro con Stripe (tarjeta, Apple Pay o Google Pay) · Sin ataduras · Al activarlo te damos de baja automáticamente de la remesa bancaria del mes que viene.</p>
      </form>
      <p className={s.reviews}>4,9 ★ · Reseñas verificadas en Google</p>
    </div></main>
  );
}
