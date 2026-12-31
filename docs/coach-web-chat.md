# Coach Online · chat web

> Estado: canal secundario. Desde el 31/12/2026 el canal principal es Telegram (ver [Coach Online · Telegram](coach-telegram.md)). Hay un único coach, Marcos.

El chat web conserva su implementación anterior. Las referencias históricas de este documento a Dani o Lucía no describen la oferta actual.

## Flujo

1. Pago de Coach Online → `/gracias` → `GET /api/checkout/session` crea el token firmado (HMAC, `coach-token.ts`) y devuelve `coachChatUrl = /coach?t=<token>`.
2. Botón «Abrir mi chat con tu coach» → `/coach?t=<token>`. El cliente llama a `POST /api/coach/web/session`, que valida el token (HMAC + registro en Blobs + sesión de Stripe pagada + suscripción activa, igual que el webhook de Telegram), crea el miembro `web_<id>` y guarda el token en la cookie httpOnly `sg_coach` (1 año). La URL se limpia (`?t` desaparece) y se puede volver a `/coach` sin token.
3. Primera vez: dos tarjetas (Dani / Lucía) → `POST /api/coach/web/coach`. «Cambiar de coach» (botón o escribirlo) vuelve a mostrar la elección conservando ficha y memoria.
4. Mensajes: `GET /api/coach/web/messages` (polling cada ~20 s) y `POST /api/coach/web/messages`.

## Motor (reutilizado de `coach-store.ts`)

- Ficha + progreso + resumen permanente, persona (nombre/género), tono, Gemini `gemini-3.5-flash-lite`.
- `replyToPending`: respuesta con retardo `COACH_REPLY_DELAY_MINUTES` (5 por defecto, **0 = inmediata**). El cron está desactivado. Con la pestaña abierta, responde la propia consulta del chat en cuanto vence el retardo.
- Check-in diario y plan mensual periódicos: desactivados junto con el cron. La renovación de Stripe sigue pudiendo enviar el plan mensual.
- Local sin Netlify Blobs: `COACH_LOCAL_STORE_DIR=/ruta` (solo desarrollo/tests).
- Modo prueba (solo preview/local): `COACH_WEB_TEST_MODE=1` permite activar un token HMAC válido sin pago real. **No ponerlo en producción.**

## Avisos proactivos (pendiente)

No hay push. `src/lib/coach-notify.ts` deja preparado el hook `notifyCoachWebMessage`: se llama al entregar cualquier mensaje del coach a un miembro web y, si el cliente no ha tenido el chat abierto en los últimos 10 min, construye el email («Dani te ha escrito» + enlace `/coach?t=…`). **Hoy no envía nada** (`sendChatEmail` es un stub que devuelve `false`).

**Falta decidir el remitente** (dirección y proveedor: Resend, Gmail/Workspace, Hostinger Reach…). Con eso solo hay que implementar `sendChatEmail`.

## Variables de entorno

| Variable | Uso |
| --- | --- |
| `GEMINI_API_KEY` | Motor del coach |
| `COACH_TOKEN_SECRET` | Firma de tokens (si falta, usa `STRIPE_SECRET_KEY`) |
| `COACH_REPLY_DELAY_MINUTES` | Retardo de respuesta (0 = inmediato) |
| `COACH_CRON_SECRET` | Solo para lanzar `/api/coach/process-queue` a mano |
| `COACH_WEB_TEST_MODE` | Solo preview/local |
