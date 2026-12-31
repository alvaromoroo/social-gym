# Plantillas de WhatsApp · Coach Online (Marcos)

> **Retiradas desde el 31/12/2026.** Social Gym ya no envía mensajes del coach por WhatsApp. No crear ni enviar estas plantillas. Documentación histórica.

El coach puede escribir primero (check-in diario, plan mensual, respuesta tardía) **solo con plantillas aprobadas** cuando han pasado más de 24 h desde el último mensaje del cliente. Dentro de la ventana de 24 h se envía texto libre generado por el motor.

Idioma: `es` · Categoría: **UTILITY** (seguimiento de un servicio ya contratado). Sin mención a bot, IA ni Telegram. El nombre de cada plantilla es configurable con `WHATSAPP_TEMPLATE_CHECKIN`, `WHATSAPP_TEMPLATE_PLAN` y `WHATSAPP_TEMPLATE_REPLY`; el orden y número de variables **debe coincidir** con lo de abajo.

## 1. `coach_checkin_diario` (check-in diario)

- Variables: `{{1}}` nombre del alumno, `{{2}}` nombre del coach (Marcos).
- Cuerpo:

> Hola {{1}}, soy {{2}}, tu entrenador en Coach Online Social Gym. ¿Hoy has entrenado? ¿Qué tal fue? Cuéntame cómo vas con los entrenos y las comidas y lo ajustamos.

- Ejemplos al enviar a revisión: `{{1}}` = Carlos, `{{2}}` = Marcos.
- Sin botones: la respuesta del cliente abre la ventana y continúa la conversación normal.

## 2. `coach_plan_mensual` (plan mensual)

- Variables: `{{1}}` nombre del alumno, `{{2}}` número de mes del plan.
- Cuerpo:

> Hola {{1}}, tu plan del mes {{2}} de Coach Online Social Gym ya está preparado. Pulsa el botón y te lo envío por aquí.

- Botón de respuesta rápida: **Ver mi plan**.
- Ejemplos: `{{1}}` = Carlos, `{{2}}` = 2.
- Al pulsar el botón se abre la ventana y el sistema entrega el plan completo que estaba retenido.

## 3. `coach_respuesta_pendiente` (respuesta tardía)

Se usa solo si la respuesta a un mensaje del cliente se genera cuando la ventana de 24 h ya se cerró (por ejemplo, tras una incidencia).

- Variables: `{{1}}` nombre del alumno, `{{2}}` nombre del coach.
- Cuerpo:

> Hola {{1}}, soy {{2}}. Ya tengo preparada la respuesta a tu mensaje. Pulsa el botón y te la envío por aquí.

- Botón de respuesta rápida: **Ver respuesta**.

## Cómo crearlas

En WhatsApp Manager → Plantillas de mensajes → Crear plantilla (categoría Utilidad, idioma Español), o por API:

```bash
curl -X POST "https://graph.facebook.com/v21.0/$WHATSAPP_BUSINESS_ACCOUNT_ID/message_templates" \
  -H "Authorization: Bearer $WHATSAPP_ACCESS_TOKEN" -H "Content-Type: application/json" \
  -d '{
    "name": "coach_plan_mensual", "language": "es", "category": "UTILITY",
    "components": [
      {"type": "BODY",
       "text": "Hola {{1}}, tu plan del mes {{2}} de Coach Online Social Gym ya está preparado. Pulsa el botón y te lo envío por aquí.",
       "example": {"body_text": [["Carlos", "2"]]}},
      {"type": "BUTTONS", "buttons": [{"type": "QUICK_REPLY", "text": "Ver mi plan"}]}
    ]}'
```

(Repetir con las otras dos; la del check-in no lleva `BUTTONS`.)

## Notas

- Meta puede reclasificar una plantilla a MARKETING (se cobra más y requiere consentimiento). Si pasa, hay que ajustar el texto para que sea claramente de servicio (sin ofertas ni promociones) o aceptar la categoría.
- Sin método de pago en WhatsApp Manager las plantillas no salen. El cron lo detecta (la API falla) y reintenta cada 6 h como máximo, sin saturar a Meta.
- Mientras una plantilla no esté aprobada, el check-in y el plan solo se pueden enviar si el cliente escribió en las últimas 24 h.
