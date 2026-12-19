"use client";

import { useEffect, type ReactElement, type ReactNode } from "react";

import { usePathname } from "@/i18n/navigation";

const LANDING = new Set([
  "/pase-prueba",
  "/oferta-7-dias",
  "/hyrox-programas",
  "/gracias",
]);

const LIGHT = new Set(["/membresias"]);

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

  useEffect(() => {
    const root = document.documentElement;
    if (!light) {
      root.removeAttribute("data-conversion");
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
