# Coach Online · chat web

> Estado: canal secundario inactivo. El canal principal es WhatsApp (ver docs/whatsapp-setup.md). Hay un único coach, Marcos.

Canal principal del Coach Online: chat propio en `/coach` (el coach aparece solo como Dani o Lucía, con su foto). El canal Telegram sigue en el código (`api/telegram/webhook`, `sendTelegramMessage`…) pero está **inactivo y fuera de todo texto visible**.

## Flujo

1. Pago de Coach Online → `/gracias` → `GET /api/checkout/session` crea el token firmado (HMAC, `coach-token.ts`) y devuelve `coachChatUrl = /coach?t=<token>`.
2. Botón «Abrir mi chat con tu coach» → `/coach?t=<token>`. El cliente llama a `POST /api/coach/web/session`, que valida el token (HMAC + registro en Blobs + sesión de Stripe pagada + suscripción activa, igual que el webhook de Telegram), crea el miembro `web_<id>` y guarda el token en la cookie httpOnly `sg_coach` (1 año). La URL se limpia (`?t` desaparece) y se puede volver a `/coach` sin token.
3. Primera vez: dos tarjetas (Dani / Lucía) → `POST /api/coach/web/coach`. «Cambiar de coach» (botón o escribirlo) vuelve a mostrar la elección conservando ficha y memoria.
4. Mensajes: `GET /api/coach/web/messages` (polling cada ~20 s) y `POST /api/coach/web/messages`.

## Motor (reutilizado de `coach-store.ts`)

- Ficha + progreso + resumen permanente, persona (nombre/género), tono, Gemini `gemini-3.5-flash-lite`.
- `replyToPending`: respuesta con retardo `COACH_REPLY_DELAY_MINUTES` (30 por defecto, **0 = inmediata**). La responde el cron (`*/10`) o, con la pestaña abierta, el propio `GET` en cuanto vence el retardo.
- Check-in semanal y plan mensual: mismo cron, entregados con `deliverToMember` (web → transcripción del chat).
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
