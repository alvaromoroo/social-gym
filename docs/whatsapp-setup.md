# WhatsApp Cloud API · canal retirado del coach Marcos

> **Retirado desde el 31/12/2026.** El número anterior ya no pertenece a Social Gym. Este canal está desactivado en código: no recibe ni envía mensajes. No lo vuelvas a configurar. Los datos anteriores se conservan. El canal actual es Telegram (ver [Coach Online · Telegram](coach-telegram.md)). Lo siguiente es documentación histórica.

## Flujo del cliente

1. Paga Coach Online → `/gracias` → botón **«Escribir a Marcos por WhatsApp»**. Abre el enlace antiguo de WhatsApp con el texto «Hola Marcos, ya soy alumno de Coach Online. Mi código: sg_…» (el token firmado de la compra).
2. Al recibir ese mensaje, el webhook valida el código (firma, sesión de Stripe pagada, suscripción activa), crea el alumno con clave = teléfono (`wa_<teléfono>`) y Marcos se presenta. Un código solo se puede vincular a un teléfono.
3. **La primera respuesta es inmediata**: el primer mensaje del cliente tras vincular se responde en el propio webhook (justo después de confirmar la recepción a Meta, sin esperar al cron). Después, cada mensaje entra en cola y Marcos responde pasados `COACH_REPLY_DELAY_MINUTES` (5 por defecto) mediante el cron (`*/2`, así la respuesta llega entre los 5 y los 7 min), siempre dentro de la ventana de 24 h. Usa la misma ficha, memoria y tono. Si la respuesta inmediata falla, el mensaje ya está guardado y lo responde el cron.
4. Check-in diario y plan mensual: texto libre si hay ventana abierta; si no, plantilla (ver `docs/whatsapp-templates.md`) y el texto completo se entrega cuando el cliente responde o pulsa el botón.
5. Los audios, imágenes, etc. reciben «De momento solo puedo leer mensajes de texto».

## Variables de entorno (Netlify, producción)

| Variable | Valor |
| --- | --- |
| `WHATSAPP_ACCESS_TOKEN` | Token permanente de usuario del sistema con permiso `whatsapp_business_messaging` |
| `WHATSAPP_PHONE_NUMBER_ID` | `ID del número antiguo` |
| `WHATSAPP_APP_SECRET` | App Secret de la app de Meta (valida `X-Hub-Signature-256`) |
| `WHATSAPP_VERIFY_TOKEN` | Cadena aleatoria que eliges tú; la misma en el panel de Meta |
| `GEMINI_API_KEY` | Motor del coach |
| `COACH_REPLY_DELAY_MINUTES` | `5` (por defecto; `0` = todo inmediato, solo pruebas) |
| `COACH_TOKEN_SECRET` | Opcional (si falta usa `STRIPE_SECRET_KEY`) |
| `WHATSAPP_TEMPLATE_CHECKIN` / `_PLAN` / `_REPLY` | Opcionales; por defecto `coach_checkin_diario`, `coach_plan_mensual`, `coach_respuesta_pendiente` |
| `WHATSAPP_GRAPH_BASE_URL` | Solo para pruebas con un mock |

No definir `COACH_WEB_TEST_MODE` en producción.

## Meta for Developers

1. App de tipo Empresa con el producto WhatsApp, vinculada a la cuenta de WhatsApp Business del número.
2. Webhook → Callback URL `https://socialgym.club/api/whatsapp/webhook`, Verify token = `WHATSAPP_VERIFY_TOKEN`, suscribir el campo **messages**.
3. Crear el usuario del sistema y el token permanente; copiar el App Secret.
4. Crear y enviar a revisión las 3 plantillas.
5. (Opcional, para que las plantillas salgan) Método de pago en WhatsApp Manager.

## Pruebas locales con mocks

```bash
python3 wa_mock_graph.py                     # Graph API falso en :4010, registra en /tmp/wa_mock_log.jsonl
COACH_WEB_TEST_MODE=1 COACH_REPLY_DELAY_MINUTES=0 COACH_LOCAL_STORE_DIR=/tmp/coach-local-store \
COACH_TOKEN_SECRET=… COACH_CRON_SECRET=localcron WHATSAPP_ACCESS_TOKEN=mock WHATSAPP_PHONE_NUMBER_ID=ID del número antiguo \
WHATSAPP_APP_SECRET=mock-app-secret WHATSAPP_VERIFY_TOKEN=mock-verify \
WHATSAPP_GRAPH_BASE_URL=http://127.0.0.1:4010/v21.0 npx next dev -p 3107
python3 wa_test.py                           # firma, vinculación, respuesta, ventana cerrada, plantillas
```

Ahora se usa Telegram desde la página de confirmación del pago. El chat web sigue en el código como canal secundario.
