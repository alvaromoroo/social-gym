/**
 * Campaign attribution captured on landing and forwarded to Checkout.
 *
 * Stored in sessionStorage and a first-party cookie so a visitor who accepts
 * cookies and one who does not still keep UTMs for the current visit.
 */

export interface Attribution {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  utm_term?: string;
  fbclid?: string;
  fbp?: string;
  fbc?: string;
}

const STORAGE_KEY = "sg-attribution";
const COOKIE_KEY = "sg_attr";
const UTM_KEYS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
] as const;

function readCookie(name: string): string | undefined {
  const parts = document.cookie.split("; ");
  for (const part of parts) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    if (part.slice(0, eq) === name) {
      return decodeURIComponent(part.slice(eq + 1));
    }
  }
  return undefined;
}

function writeCookie(name: string, value: string): void {
  document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=2592000; SameSite=Lax`;
}

function parseStored(raw: string | null): Attribution {
  if (raw === null || raw === "") return {};
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== "object" || value === null) return {};
    return value;
  } catch {
    return {};
  }
}

export function readAttribution(): Attribution {
  if (typeof window === "undefined") return {};
  const fromSession = parseStored(sessionStorage.getItem(STORAGE_KEY));
  const fromCookie = parseStored(readCookie(COOKIE_KEY) ?? null);
  return { ...fromCookie, ...fromSession, ...pixelCookies() };
}

function pixelCookies(): Pick<Attribution, "fbp" | "fbc"> {
  return {
    fbp: readCookie("_fbp"),
    fbc: readCookie("_fbc"),
  };
}

/** Reads UTMs / fbclid from the current URL and persists them. */
export function captureAttribution(): Attribution {
  if (typeof window === "undefined") return {};

  const params = new URLSearchParams(window.location.search);
  const next: Attribution = { ...readAttribution() };

  for (const key of UTM_KEYS) {
    const value = params.get(key);
    if (value !== null && value !== "") next[key] = value;
  }

  const fbclid = params.get("fbclid");
  if (fbclid !== null && fbclid !== "") {
    next.fbclid = fbclid;
    if (next.fbc === undefined || next.fbc === "") {
      next.fbc = `fb.1.${String(Date.now())}.${fbclid}`;
    }
  }

  const serialised = JSON.stringify(next);
  try {
    sessionStorage.setItem(STORAGE_KEY, serialised);
  } catch {
    // Private mode can throw; the cookie still keeps the visit.
  }
  writeCookie(COOKIE_KEY, serialised);
  return { ...next, ...pixelCookies() };
}

export function newEventId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `sg-${String(Date.now())}-${Math.random().toString(16).slice(2)}`;
}
