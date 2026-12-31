export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Canal retirado desde el 31/12/2026. No se leen, guardan ni responden
 * mensajes, aunque sigan configuradas las credenciales anteriores.
 */
export function GET(): Response {
  return new Response("Este canal ya no está disponible.", { status: 410 });
}

export function POST(): Response {
  return new Response("Este canal ya no está disponible.", { status: 410 });
}
