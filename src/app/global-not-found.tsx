import type { Metadata } from "next";
import { Archivo_Black } from "next/font/google";
import localFont from "next/font/local";

import { NextIntlClientProvider } from "next-intl";

import { CookieBanner } from "@/components/consent/CookieBanner";
import { Typography } from "@/components/layout/Typography";

import "./globals.css";
import styles from "./global-not-found.module.css";

const archivoBlack = Archivo_Black({
  variable: "--font-archivo-black",
  weight: "400",
  subsets: ["latin"],
  display: "swap",
});

const satoshi = localFont({
  src: "../fonts/Satoshi-Variable.woff2",
  variable: "--font-satoshi",
  weight: "300 900",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Página no encontrada | Social Gym",
  description: "La página que buscas no existe o ha cambiado de dirección.",
  robots: { index: false, follow: true },
};

/**
 * 404 global en español. Las URL que no coinciden con ninguna ruta no pasan
 * por el layout de [locale], así que esta página trae sus propios estilos.
 */
export default function GlobalNotFound() {
  return (
    <html
      lang="es"
      className={
        archivoBlack.variable + " " + satoshi.variable + " h-full antialiased"
      }
    >
      <body className={styles.body}>
        <main className={styles.main}>
          <a className={styles.brand} href="/" aria-label="Social Gym, inicio">
            <img src="/logo.png" alt="" width={44} height={44} />
            <span>SOCIAL GYM</span>
          </a>
          <p className={styles.code}>Error 404</p>
          <h1 className={styles.title}>Esta página no existe</h1>
          <p className={styles.lead}>
            Puede que el enlace esté mal escrito o que la página haya cambiado
            de dirección. Desde aquí puedes volver al inicio o elegir tu bono.
          </p>
          <div className={styles.actions}>
            <a className={styles.primary} href="/empezar">
              Empezar
            </a>
            <a className={styles.secondary} href="/">
              Ir al inicio
            </a>
          </div>
        </main>
        <NextIntlClientProvider
          locale="es"
          messages={{}}
          timeZone="Europe/Madrid"
        >
          <CookieBanner />
        </NextIntlClientProvider>
        <Typography />
      </body>
    </html>
  );
}
