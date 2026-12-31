/**
 * Desactivada: sin programación periódica, para no consumir invocaciones.
 * Los datos de los alumnos se conservan. Telegram responde a través de su
 * webhook únicamente cuando escribe un alumno.
 */
export default async function handler(): Promise<Response> {
  return new Response(JSON.stringify({ ok: true, disabled: true }), {
    status: 410,
    headers: { "Content-Type": "application/json" },
  });
}
