"use client";

import { useLayoutEffect, type ReactElement, type ReactNode } from "react";

import { usePathname } from "@/i18n/navigation";

const LANDING = new Set([
  "/primera-visita",
  "/pase-prueba",
  "/oferta-7-dias",
  "/navidad",
  "/hyrox-programas",
  "/gracias",
  "/coach",
]);

const LIGHT = new Set(["/membresias", "/empezar", "/alta", "/bienvenida"]);

export function ConversionChrome({
  header,
  footer,
  children,
}: {
  header: ReactNode;
  footer: ReactNode;
  children: ReactNode;
}): ReactElement {
  const pathname = usePathname();
  const landing = LANDING.has(pathname);
  const light = landing || LIGHT.has(pathname);
  const hyrox = pathname === "/hyrox-programas";

  useLayoutEffect(() => {
    const root = document.documentElement;
    root.removeAttribute("data-conversion");
    root.removeAttribute("data-landing");
    if (!light) {
      return;
    }
    root.setAttribute("data-conversion", hyrox ? "hyrox" : "light");
    if (landing) root.setAttribute("data-landing", "");
    else root.removeAttribute("data-landing");
    return () => {
      root.removeAttribute("data-conversion");
      root.removeAttribute("data-landing");
    };
  }, [hyrox, landing, light]);

  return (
    <>
      {landing ? null : header}
      <main
        id="contenido"
        className={landing ? "flex-1" : "flex-1 pt-[var(--header-height)]"}
      >
        {children}
      </main>
      {landing ? null : footer}
    </>
  );
}
