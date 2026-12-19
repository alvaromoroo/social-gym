"use client";

import { useLayoutEffect, type ReactElement, type ReactNode } from "react";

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

  useLayoutEffect(() => {
    const root = document.documentElement;
    root.removeAttribute("data-conversion");
    root.removeAttribute("data-landing");
    root.removeAttribute("data-home");
    if (pathname === "/") root.setAttribute("data-home", "");
    if (!light) {
      return () => {
        root.removeAttribute("data-home");
      };
    }
    root.setAttribute("data-conversion", hyrox ? "hyrox" : "light");
    if (landing) root.setAttribute("data-landing", "");
    return () => {
      root.removeAttribute("data-conversion");
      root.removeAttribute("data-landing");
      root.removeAttribute("data-home");
    };
  }, [hyrox, landing, light, pathname]);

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
