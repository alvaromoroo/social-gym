import { NextResponse } from "next/server";

import { upsertVirtuagymMember } from "@/lib/virtuagym";
import {
  sendWelcomeEmail,
  WELCOME_GIFT_FILE_PATH,
  WELCOME_GIFT_PAGE_PATH,
} from "@/lib/welcome-email";

export const runtime = "nodejs";

interface RegisterBody {
  firstName?: string;
  lastName?: string;
  email?: string;
  dni?: string;
  phone?: string;
  street?: string;
  zipCode?: string;
  city?: string;
  socialHandle?: string;
  acceptTerms?: boolean;
}

const DNI_LETTERS = "TRWAGMYFPDXBNJZSQVHLCKE";

function normalizeDni(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

function isValidSpanishDniNie(raw: string): boolean {
  const value = normalizeDni(raw);
  if (!/^([0-9]{8}|[XYZ][0-9]{7})[A-Z]$/.test(value)) {
    return false;
  }
  const prefix = value[0];
  let numericPart = value.slice(0, 8);
  if (prefix === "X") numericPart = `0${value.slice(1, 8)}`;
  else if (prefix === "Y") numericPart = `1${value.slice(1, 8)}`;
  else if (prefix === "Z") numericPart = `2${value.slice(1, 8)}`;
  const num = Number.parseInt(numericPart, 10);
  if (Number.isNaN(num)) return false;
  return DNI_LETTERS[num % 23] === value[8];
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

function normalizePhone(raw: string): string {
  const cleaned = raw.trim().replace(/[\s().-]+/g, "");
  return cleaned;
}

function isValidPhone(raw: string): boolean {
  const digits = raw.replace(/\D/g, "");
  return digits.length >= 9 && digits.length <= 15;
}

function normalizeSocial(raw: string | undefined): string | undefined {
  const trimmed = (raw ?? "").trim();
  if (trimmed === "") return undefined;
  const cleaned = trimmed.replace(/^@+/, "").slice(0, 60);
  return cleaned === "" ? undefined : `@${cleaned}`;
}

export async function POST(request: Request): Promise<NextResponse> {
  let body: RegisterBody;
  try {
    body = (await request.json()) as RegisterBody;
  } catch {
    return NextResponse.json(
      { error: "Los datos enviados no son válidos." },
      { status: 400 },
    );
  }

  const firstName = (body.firstName ?? "").trim();
  const lastName = (body.lastName ?? "").trim();
  const email = (body.email ?? "").trim().toLowerCase();
  const dni = normalizeDni(body.dni ?? "");
  const phone = normalizePhone(body.phone ?? "");
  const street = (body.street ?? "").trim();
  const zipCode = (body.zipCode ?? "").trim();
  const city = (body.city ?? "").trim();
  const socialHandle = normalizeSocial(body.socialHandle);

  const errors: Record<string, string> = {};

  if (firstName.length < 2) errors.firstName = "Introduce tu nombre.";
  if (lastName.length < 2) errors.lastName = "Introduce tus apellidos.";
  if (!isValidEmail(email)) errors.email = "Introduce un correo electrónico válido.";
  if (!isValidSpanishDniNie(dni)) {
    errors.dni = "Introduce un DNI o NIE válido (ej. 12345678Z o X1234567L).";
  }
  if (!isValidPhone(phone)) {
    errors.phone = "Introduce un teléfono válido (al menos 9 dígitos).";
  }
  if (street.length < 4) {
    errors.street = "Introduce tu dirección (calle y número).";
  }
  if (!/^\d{5}$/.test(zipCode)) {
    errors.zipCode = "Introduce un código postal de 5 dígitos.";
  }
  if (city.length < 2) {
    errors.city = "Introduce tu localidad.";
  }
  if (body.acceptTerms !== true) {
    errors.acceptTerms =
      "Debes aceptar la política de privacidad y las normas del club.";
  }

  if (Object.keys(errors).length > 0) {
    return NextResponse.json(
      {
        error: "Revisa los campos marcados antes de continuar.",
        errors,
      },
      { status: 400 },
    );
  }

  try {
    const result = await upsertVirtuagymMember({
      email,
      firstname: firstName,
      lastname: lastName,
      name: `${firstName} ${lastName}`,
      phone,
      dni,
      street,
      zipCode,
      place: city,
      socialHandle,
      externalId: `web-alta-${dni}`,
      allowUpdateExisting: false,
    });

    if (result.alreadyExists) {
      return NextResponse.json(
        {
          error:
            "Ya existe una ficha registrada con ese correo. Si ya eres socio, entra desde la app o escríbenos por WhatsApp para actualizar tus datos.",
        },
        { status: 409 },
      );
    }

    const raffleEntered = socialHandle !== undefined;
    let welcomeEmailSent = false;
    try {
      const origin = request.headers.get("origin") ?? undefined;
      const emailResult = await sendWelcomeEmail({
        to: email,
        firstName,
        raffleEntered,
        baseUrl: process.env.NEXT_PUBLIC_SITE_URL ?? origin,
      });
      welcomeEmailSent = emailResult.sent;
    } catch (emailError) {
      console.error("Non-blocking welcome email error", emailError);
    }

    return NextResponse.json({
      ok: true,
      mode: result.skipped ? "demo" : "live",
      memberId: result.memberId,
      raffleEntered,
      welcomeEmailSent,
      giftUrl: WELCOME_GIFT_PAGE_PATH,
      giftDownloadUrl: WELCOME_GIFT_FILE_PATH,
      member: {
        firstName,
        lastName,
        fullName: `${firstName} ${lastName}`,
        email,
        phone,
      },
    });
  } catch (error) {
    console.error("Member registration failed", error);
    return NextResponse.json(
      {
        error:
          "No hemos podido completar tu alta ahora mismo. Inténtalo de nuevo en unos segundos o escríbenos por WhatsApp.",
      },
      { status: 502 },
    );
  }
}
