# Coach Online · Telegram

Desde el 31/12/2026, Telegram es el canal del Coach Online de Social Gym. Se usa la cuenta existente @SocialGymCoachBot (https://t.me/SocialGymCoachBot).

1. El cliente paga Coach Online. En la página de confirmación del pago, GET /api/checkout/session devuelve coachTelegramUrl, un enlace personal con el token firmado de la compra.
2. El cliente abre Telegram y pulsa «Iniciar». El webhook /api/telegram/webhook comprueba la compra y la suscripción y activa al alumno.
3. Los mensajes del alumno se guardan y el mismo webhook genera la respuesta después de confirmar la recepción, comprobando antes que la suscripción sigue activa. Ya no se aplica el retardo anterior.

La función coach-reply-cron está desactivada y ya no tiene programación. Los mensajes de seguimiento diario que enviaba quedan pausados. El plan mensual por renovación sigue dependiendo del webhook de Stripe.

Variables: NEXT_PUBLIC_TELEGRAM_BOT_USERNAME, TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET, COACH_TOKEN_SECRET (o STRIPE_SECRET_KEY) y GEMINI_API_KEY.

Antes de mostrar la oferta a los clientes hay que comprobar que el webhook de Telegram apunta a https://socialgym.club/api/telegram/webhook y hacer una prueba completa. El WhatsApp general del gimnasio (941 05 14 33) no cambia.
