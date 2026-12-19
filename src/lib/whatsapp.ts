const DEFAULT_NUMBER = "34941051433";

export const WHATSAPP_PREFILL =
  "Hola, os escribo desde socialgym.club. Quiero información sobre Social Gym.";

export function whatsappNumber(): string {
  const fromEnv = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "").replace(
    /\D/g,
    "",
  );
  return fromEnv === "" ? DEFAULT_NUMBER : fromEnv;
}

export function whatsappHref(message = WHATSAPP_PREFILL): string {
  return `https://wa.me/${whatsappNumber()}?text=${encodeURIComponent(message)}`;
}
