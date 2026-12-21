import type { NavItem } from "@/types/content";

const disciplinas = {
  label: "Disciplinas",
  href: "/disciplinas",
} satisfies NavItem;

const pagar = {
  label: "Pago online",
  href: "/empezar",
} satisfies NavItem;

const alta = {
  label: "Alta nueva",
  href: "/alta",
} satisfies NavItem;

const horarios = { label: "Horarios", href: "/horarios" } satisfies NavItem;
const contacto = { label: "Contacto", href: "/contacto" } satisfies NavItem;

export const mainNav = [
  disciplinas,
  horarios,
  contacto,
] satisfies NavItem[];

export const headerNav = [alta, pagar] satisfies NavItem[];

export const menuNav = [
  pagar,
  alta,
  disciplinas,
  horarios,
  contacto,
] satisfies NavItem[];

export const menuCta = pagar;

/** Footer-only links. Every page must reach these three. */
export const legalNav = [
  { label: "Aviso legal", href: "/aviso-legal" },
  { label: "Política de privacidad", href: "/privacidad" },
  { label: "Política de cookies", href: "/cookies" },
] satisfies NavItem[];
