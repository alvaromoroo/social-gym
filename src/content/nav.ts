import type { NavItem } from "@/types/content";

const disciplinas = {
  label: "Disciplinas",
  href: "/disciplinas",
} satisfies NavItem;

const empezar = {
  label: "Empezar",
  href: "/empezar",
} satisfies NavItem;

const alta = {
  label: "Alta nueva",
  href: "/alta",
} satisfies NavItem;

const horarios = { label: "Horarios", href: "/horarios" } satisfies NavItem;
const contacto = { label: "Contacto", href: "/contacto" } satisfies NavItem;

export const mainNav = [
  disciplinas,
  horarios,
  contacto,
] satisfies NavItem[];

export const headerNav = [alta, empezar] satisfies NavItem[];

export const menuNav = [
  empezar,
  alta,
  disciplinas,
  horarios,
  contacto,
] satisfies NavItem[];

export const menuCta = empezar;

/** Footer-only links. Every page must reach these three. */
export const legalNav = [
  { label: "Aviso legal", href: "/aviso-legal" },
  { label: "Política de privacidad", href: "/privacidad" },
  { label: "Política de cookies", href: "/cookies" },
] satisfies NavItem[];
