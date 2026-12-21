/**
 * Automatic welcome email sent when a new member registers via /alta.
 *
 * Uses Resend HTTP API when RESEND_API_KEY is configured (no extra SDK needed).
 * Never throws or blocks registration when email credentials are not set.
 */

export const WELCOME_GIFT_PAGE_PATH = "/bienvenida";
export const WELCOME_GIFT_FILE_PATH =
  "/regalos/guia-inicio-social-gym-14-dias.pdf";

export interface WelcomeEmailInput {
  to: string;
  firstName: string;
  raffleEntered: boolean;
  baseUrl?: string;
}

export interface WelcomeEmailResult {
  sent: boolean;
  provider?: "resend";
  reason?: "not_configured" | "provider_error";
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function resolveBaseUrl(inputBaseUrl?: string): string {
  const raw =
    inputBaseUrl ?? process.env.NEXT_PUBLIC_SITE_URL ?? "https://socialgym.club";
  return raw.replace(/\/+$/, "");
}

export function buildWelcomeEmail(input: WelcomeEmailInput): {
  subject: string;
  html: string;
  text: string;
  giftPageUrl: string;
  giftDownloadUrl: string;
} {
  const baseUrl = resolveBaseUrl(input.baseUrl);
  const firstName = input.firstName.trim() || "socio";
  const safeName = escapeHtml(firstName);
  const giftPageUrl = `${baseUrl}${WELCOME_GIFT_PAGE_PATH}`;
  const giftDownloadUrl = `${baseUrl}${WELCOME_GIFT_FILE_PATH}`;
  const startUrl = `${baseUrl}/empezar`;

  const subject = `Bienvenido a Social Gym, ${firstName} · Aquí tienes tu guía gratis de 14 días`;

  const raffleHtml = input.raffleEntered
    ? `<tr>
        <td style="padding:0 0 20px 0;">
          <div style="background:#F6F7F9;border-left:3px solid #6E4BF0;border-radius:10px;padding:14px 16px;font-size:14px;line-height:1.5;color:#111318;">
            <strong>★ Participación confirmada en el sorteo mensual:</strong> ya estás dentro por haber añadido tus redes sociales en el alta. ¡Mucha suerte!
          </div>
        </td>
      </tr>`
    : "";

  const raffleText = input.raffleEntered
    ? "\n★ Participación confirmada en el sorteo mensual por haber añadido tus redes sociales en el alta. ¡Mucha suerte!\n"
    : "";

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#F6F7F9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#111318;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F6F7F9;padding:28px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E5E7EB;">
          <tr>
            <td style="height:5px;background-color:#6E4BF0;font-size:0;line-height:0;">&nbsp;</td>
          </tr>
          <tr>
            <td style="padding:32px 28px 24px 28px;">
              <p style="margin:0 0 10px 0;font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#6E4BF0;">
                Social Gym · Calahorra · Centro Oficial HYROX
              </p>
              <h1 style="margin:0 0 14px 0;font-size:26px;line-height:1.18;font-weight:800;color:#111318;">
                Hola ${safeName}, bienvenido a Social Gym
              </h1>
              <p style="margin:0 0 20px 0;font-size:15px;line-height:1.6;color:#3D4150;">
                Tu ficha de socio ya está registrada. Para que empieces con buen pie desde el primer día,
                te regalamos nuestra <strong>Guía de Inicio Social Gym · Tus Primeros 14 Días</strong>.
              </p>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="padding:0 0 20px 0;">
                    <div style="background:#F6F7F9;border:1px solid #E5E7EB;border-radius:12px;padding:18px 20px;">
                      <p style="margin:0 0 8px 0;font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#6E4BF0;">
                        Tu regalo de bienvenida
                      </p>
                      <p style="margin:0 0 10px 0;font-size:16px;font-weight:700;color:#111318;">
                        Guía de Inicio · Tus Primeros 14 Días
                      </p>
                      <ul style="margin:0;padding-left:18px;font-size:14px;line-height:1.6;color:#3D4150;">
                        <li>Plan semanal de 14 días (3 días/semana) para arrancar sin agujetas imposibles.</li>
                        <li>3 rutinas completas listas para sala: Fuerza base, Quema grasa y <strong>Mini-HYROX 30'</strong>.</li>
                        <li>Guía práctica de alimentación real, lista de la compra y 5 comidas rápidas altas en proteína.</li>
                      </ul>
                    </div>
                  </td>
                </tr>

                ${raffleHtml}

                <tr>
                  <td style="padding:4px 0 14px 0;" align="center">
                    <a href="${giftPageUrl}" style="display:inline-block;background-color:#6E4BF0;color:#FFFFFF;text-decoration:none;font-weight:700;font-size:15px;padding:14px 26px;border-radius:999px;">
                      Abrir y guardar mi guía gratis
                    </a>
                  </td>
                </tr>
                <tr>
                  <td style="padding:0 0 22px 0;" align="center">
                    <a href="${giftDownloadUrl}" style="font-size:13px;font-weight:600;color:#6E4BF0;text-decoration:underline;">
                      Descargar directamente en tu móvil
                    </a>
                  </td>
                </tr>

                <tr>
                  <td style="border-top:1px solid #ECEEF2;padding:20px 0 0 0;">
                    <p style="margin:0 0 14px 0;font-size:14px;line-height:1.55;color:#3D4150;">
                      ¿Aún no has elegido tu cuota mensual o bono? Puedes activarlo online en menos de un minuto sin pasar por recepción:
                    </p>
                    <p style="margin:0;" align="center">
                      <a href="${startUrl}" style="display:inline-block;background-color:#FFFFFF;color:#111318;text-decoration:none;font-weight:700;font-size:14px;padding:11px 22px;border-radius:999px;border:1.5px solid #111318;">
                        Elegir mi cuota o bono
                      </a>
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="background-color:#F6F7F9;padding:18px 28px;border-top:1px solid #ECEEF2;font-size:12px;line-height:1.5;color:#5C6170;text-align:center;">
              Social Gym · C. Viacampo, 12 bis · 26500 Calahorra (La Rioja)<br/>
              L–V 06:00–01:00 · Sábado 09:00–20:00 · Domingo y festivos 09:00–14:00<br/>
              WhatsApp: 941 05 14 33 · socialgym.club
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = [
    `Hola ${firstName},`,
    "",
    "Bienvenido a Social Gym. Tu ficha de socio ya está registrada.",
    "",
    "De regalo por darte de alta tienes nuestra Guía de Inicio Social Gym · Tus Primeros 14 Días:",
    "- Plan semanal de 14 días (3 días/semana) para arrancar sin agujetas imposibles.",
    "- 3 rutinas listas para hacer en sala: Fuerza base, Quema grasa e Introducción HYROX.",
    "- Guía práctica de alimentación real, lista de la compra y 5 comidas rápidas altas en proteína.",
    "",
    `Abre tu guía de bienvenida aquí: ${giftPageUrl}`,
    `Descarga directa para guardar en tu móvil: ${giftDownloadUrl}`,
    raffleText,
    "Si aún no has elegido tu cuota mensual o bono, puedes hacerlo online en segundos:",
    startUrl,
    "",
    "Nos vemos en sala,",
    "Equipo Social Gym · Calahorra",
    "C. Viacampo, 12 bis · WhatsApp 941 05 14 33",
  ].join("\n");

  return { subject, html, text, giftPageUrl, giftDownloadUrl };
}

export async function sendWelcomeEmail(
  input: WelcomeEmailInput,
): Promise<WelcomeEmailResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    return { sent: false, reason: "not_configured" };
  }

  const from =
    process.env.WELCOME_EMAIL_FROM?.trim() ||
    process.env.EMAIL_FROM?.trim() ||
    "Social Gym <hola@socialgym.club>";

  const { subject, html, text } = buildWelcomeEmail(input);

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [input.to],
        reply_to: "info@socialgym.club",
        subject,
        html,
        text,
      }),
    });

    if (!response.ok) {
      console.error("Welcome email provider error", response.status);
      return { sent: false, provider: "resend", reason: "provider_error" };
    }

    return { sent: true, provider: "resend" };
  } catch (error) {
    console.error("Welcome email request failed", error);
    return { sent: false, provider: "resend", reason: "provider_error" };
  }
}
