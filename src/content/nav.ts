import type { NavItem } from "@/types/content";

const disciplinas = {
  label: "Disciplinas",
  href: "/disciplinas",
} satisfies NavItem;

const pagar = {
  label: "Pagar online",
  href: "/pagar",
} satisfies NavItem;

const membresias = {
  label: "Membresías",
  href: "/membresias",
} satisfies NavItem;

const horarios = { label: "Horarios", href: "/horarios" } satisfies NavItem;
const contacto = { label: "Contacto", href: "/contacto" } satisfies NavItem;

export const mainNav = [
  disciplinas,
  membresias,
  horarios,
  contacto,
] satisfies NavItem[];

export const headerNav = [pagar] satisfies NavItem[];

export const menuNav = [
  pagar,
  membresias,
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
