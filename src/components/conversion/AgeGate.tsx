"use client";

import type { ReactElement } from "react";

export const AGE_GATE_ERROR =
  "Para continuar, marca «Acepto los términos y condiciones y tengo más de 18 años». Recuerda: acreditarás tu edad con DNI en la entrada.";

interface AgeGateProps {
  checked: boolean;
  onChange: (value: boolean) => void;
  error?: boolean;
}

/** Aviso +18 obligatorio antes de cualquier pago presencial. */
export function AgeGate({ checked, onChange, error }: AgeGateProps): ReactElement {
  return (
    <div
      style={{
        background: "#F6F7F9",
        border: "1px solid " + (error ? "#C62828" : "#E4E6EB"),
        borderRadius: 12,
        padding: "12px 14px",
        margin: "12px 0",
        color: "#111318",
        textAlign: "left",
        fontSize: 14,
        lineHeight: 1.45,
      }}
    >
      <p style={{ margin: "0 0 8px" }}>
        <strong>+18 · </strong>
        Acceso exclusivo para mayores de 18 años. Es obligatorio acreditarlo con
        DNI o documento oficial en la entrada. No se permite el acceso a menores
        de edad.
      </p>
      <label style={{ display: "flex", gap: 8, alignItems: "flex-start", cursor: "pointer", fontWeight: 600 }}>
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          style={{ marginTop: 3, accentColor: "#6D28D9", flexShrink: 0 }}
        />
        <span>
          Acepto los{" "}
          <a href="/aviso-legal" target="_blank" rel="noopener noreferrer" style={{ color: "#6D28D9", textDecoration: "underline" }}>
            términos y condiciones
          </a>{" "}
          y tengo más de 18 años
        </span>
      </label>
      {error ? (
        <p role="alert" style={{ margin: "8px 0 0", color: "#C62828", fontSize: 13 }}>
          {AGE_GATE_ERROR}
        </p>
      ) : null}
    </div>
  );
}
