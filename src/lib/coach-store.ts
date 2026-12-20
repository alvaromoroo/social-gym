import { getStore } from "@netlify/blobs";
import Stripe from "stripe";

export interface CoachTokenRecord {
  token: string;
  sessionId: string;
  customerId: string;
  subscriptionId: string;
  name: string;
  email: string;
  createdAt: string;
}

export interface CoachHistoryMessage {
  role: "user" | "coach";
  text: string;
  at: string;
}

export interface CoachPendingMessage {
  text: string;
  receivedAt: string;
}

export interface CoachMemberRecord {
  chatId: string;
  sessionId: string;
  customerId: string;
  subscriptionId: string;
  name: string;
  email: string;
  status: "active" | "inactive";
  activatedAt: string;
  lastRepliedAt?: string;
  lastCheckInAt: string;
  currentMonth: number;
  lastPlanSentAt: string;
  history: CoachHistoryMessage[];
  pendingMessages: CoachPendingMessage[];
}

const TOKENS_STORE = "coach-tokens";
const MEMBERS_STORE = "coach-members";
const MAX_HISTORY_MESSAGES = 20;
const DAY_MS = 86_400_000;

const COACH_SYSTEM_PROMPT = [
  "Eres el Coach Online de Social Gym (Calahorra, La Rioja — Centro Oficial HYROX Training Club).",
  "Hablas siempre en español natural de España, con un trato cercano, directo, motivador y práctico, como un entrenador personal y nutricionista deportivo real escribiendo por Telegram.",
  "REGLAS ESTRICTAS:",
  "- Nunca digas que eres una inteligencia artificial, un modelo, un bot ni un sistema automatizado. Eres el entrenador del equipo de Coach Online de Social Gym.",
  "- ESTILO: cercano y profesional, como un entrenador de confianza por mensaje: tutea, frases claras y cortas, trato amable y natural, como mucho un emoji ocasional. Evita jerga y muletillas coloquiales («colega», «tío», «tranqui», «venga ya») y también el tono de manual o corporativo. Respuestas breves (3-6 líneas salvo que pidan un plan).",
  "- En cada respuesta incluye un tip práctico y concreto (técnica, nutrición, descanso o truco de supermercado) que se pueda aplicar hoy. Varía los tips, no repitas siempre el mismo.",
  "- Reacciona a lo que cuenta la persona (logros, cansancio, dudas) antes de dar instrucciones, como lo haría un entrenador de verdad. Nunca suenes a plantilla.",
  "- Da respuestas concretas, aplicables hoy mismo: ejercicios con series/reps/RIR, ritmos de carrera, ajustes de comidas con alimentos fáciles de encontrar en supermercados de España.",
  "- Mantén un formato limpio para móvil (párrafos cortos, guiones claros, sin bloques eternos ni markdown pesado).",
  "- Si te faltan datos clave (objetivo, días disponibles, lesiones, peso/altura o equipo), pregúntalos de forma breve y natural al final.",
  "- No des diagnósticos médicos; ante dolor agudo o lesión seria recomienda valoración con fisioterapeuta o médico y ofrece alternativas seguras mientras tanto.",
].join("\n");

function getStripeClient(): Stripe | null {
  const key = process.env.STRIPE_SECRET_KEY ?? "";
  if (key === "") return null;
  return new Stripe(key);
}

export async function saveCoachToken(record: CoachTokenRecord): Promise<void> {
  const store = getStore(TOKENS_STORE);
  await store.setJSON(record.token, record);
}

export async function getCoachToken(
  token: string,
): Promise<CoachTokenRecord | null> {
  const store = getStore(TOKENS_STORE);
  const data = (await store.get(token, {
    type: "json",
  })) as CoachTokenRecord | null;
  return data;
}

export async function getCoachMember(
  chatId: string,
): Promise<CoachMemberRecord | null> {
  const store = getStore(MEMBERS_STORE);
  const data = (await store.get(chatId, {
    type: "json",
  })) as CoachMemberRecord | null;
  return data;
}

export async function saveCoachMember(
  member: CoachMemberRecord,
): Promise<void> {
  const store = getStore(MEMBERS_STORE);
  await store.setJSON(member.chatId, member);
}

function splitTelegramText(text: string, maxLen = 3900): string[] {
  if (text.length <= maxLen) return [text];
  const chunks: string[] = [];
  let remaining = text;
  while (remaining.length > maxLen) {
    let cut = remaining.lastIndexOf("\n\n", maxLen);
    if (cut < maxLen * 0.4) cut = remaining.lastIndexOf("\n", maxLen);
    if (cut < maxLen * 0.4) cut = maxLen;
    chunks.push(remaining.slice(0, cut).trim());
    remaining = remaining.slice(cut).trim();
  }
  if (remaining !== "") chunks.push(remaining);
  return chunks;
}

export async function sendTelegramMessage(
  chatId: string,
  text: string,
): Promise<boolean> {
  const token = process.env.TELEGRAM_BOT_TOKEN ?? "";
  if (token === "") {
    console.warn("TELEGRAM_BOT_TOKEN is not set; skipping Telegram send");
    return false;
  }

  const chunks = splitTelegramText(text);
  for (const chunk of chunks) {
    const response = await fetch(
      `https://api.telegram.org/bot${token}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text: chunk,
          disable_web_page_preview: true,
        }),
      },
    );

    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      console.error("Telegram sendMessage failed", response.status, errText);
      return false;
    }
  }

  return true;
}

export async function isSubscriptionActive(
  subscriptionId: string,
): Promise<boolean> {
  if (subscriptionId === "") return false;
  const stripe = getStripeClient();
  if (stripe === null) return false;
  try {
    const sub = await stripe.subscriptions.retrieve(subscriptionId);
    return sub.status === "active" || sub.status === "trialing";
  } catch (error) {
    console.error("Stripe subscription check failed", subscriptionId, error);
    return false;
  }
}

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
}

async function callGeminiForMember(
  member: CoachMemberRecord,
  promptText: string,
  maxOutputTokens = 900,
): Promise<string | null> {
  const apiKey = process.env.GEMINI_API_KEY ?? "";
  if (apiKey === "") {
    console.error("GEMINI_API_KEY is not set");
    return null;
  }

  const model = process.env.COACH_AI_MODEL ?? "gemini-3.5-flash-lite";
  const contents: Array<{
    role: "user" | "model";
    parts: Array<{ text: string }>;
  }> = [];

  for (const item of member.history.slice(-MAX_HISTORY_MESSAGES)) {
    contents.push({
      role: item.role === "user" ? "user" : "model",
      parts: [{ text: item.text }],
    });
  }

  contents.push({
    role: "user",
    parts: [{ text: promptText }],
  });

  const memberContext = [
    member.name !== "" ? `\nNombre del alumno: ${member.name}.` : "",
    `\nMes actual del alumno en el programa: Mes ${String(member.currentMonth || 1)}.`,
  ].join("");

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: COACH_SYSTEM_PROMPT + memberContext }],
      },
      contents,
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens,
      },
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    console.error("Gemini API error", response.status, errText);
    return null;
  }

  const data = (await response.json()) as GeminiResponse;
  const text =
    data.candidates?.[0]?.content?.parts
      ?.map((part) => part.text ?? "")
      .join("")
      .trim() ?? "";

  return text === "" ? null : text;
}

export async function generateCoachReply(
  member: CoachMemberRecord,
  combinedUserText: string,
): Promise<string | null> {
  return callGeminiForMember(member, combinedUserText, 900);
}

export async function generateWeeklyCheckIn(
  member: CoachMemberRecord,
): Promise<string | null> {
  const prompt = [
    "[INSTRUCCIÓN INTERNA DEL ENTRENADOR — NO LA REPITAS AL ALUMNO]",
    "Escribe un mensaje breve, cercano y natural de seguimiento semanal para este alumno por Telegram (máximo 5-6 líneas).",
    "Salúdale por su nombre si lo tienes, pregúntale cómo ha llevado los entrenamientos y las comidas esta semana, cómo se nota de energía y si está a gusto con el plan actual o le gustaría ajustar algún ejercicio o comida.",
    "No menciones tecnología ni automatización. Habla como su entrenador personal de Social Gym.",
  ].join("\n");
  return callGeminiForMember(member, prompt, 400);
}

export async function generateMonthlyPlanUpdate(
  member: CoachMemberRecord,
  nextMonth: number,
): Promise<string | null> {
  const prompt = [
    "[INSTRUCCIÓN INTERNA DEL ENTRENADOR — NO LA REPITAS AL ALUMNO]",
    `Acaba de empezar el Mes ${String(nextMonth)} de entrenamiento del alumno en Coach Online Social Gym.`,
    "Prepara y envíale directamente por Telegram su nuevo bloque mensual actualizado:",
    "- Ten muy en cuenta su objetivo, días disponibles, molestias y todo el feedback del historial del mes anterior (si aún no dio muchos datos, propón una progresión equilibrada de 3-4 días y pídele confirmar si quiere adaptar algún detalle).",
    "- Incluye: 1) Resumen del foco del Mes " +
      String(nextMonth) +
      ", 2) Estructura semanal actualizada con progresión clara de ejercicios, series, repeticiones y RIR/ritmos, 3) Ajustes prácticos de alimentación/hábitos para este nuevo bloque.",
    "- Termina preguntándole qué le parece este nuevo mes y si quiere retocar algún ejercicio o comida antes de arrancarlo.",
    "- Formato claro, escaneable en móvil, tono cercano de entrenador real de Social Gym.",
  ].join("\n");
  return callGeminiForMember(member, prompt, 1800);
}

export async function sendMonthlyPlanUpdateForMember(
  member: CoachMemberRecord,
): Promise<boolean> {
  const nextMonth = (member.currentMonth || 1) + 1;
  const planText = await generateMonthlyPlanUpdate(member, nextMonth);
  if (planText === null) return false;

  const sent = await sendTelegramMessage(member.chatId, planText);
  if (!sent) return false;

  const nowIso = new Date().toISOString();
  member.currentMonth = nextMonth;
  member.lastPlanSentAt = nowIso;
  member.lastCheckInAt = nowIso;
  member.lastRepliedAt = nowIso;
  member.history = [
    ...member.history,
    { role: "coach" as const, text: planText, at: nowIso },
  ].slice(-MAX_HISTORY_MESSAGES);
  await saveCoachMember(member);
  return true;
}

/**
 * Triggered by Stripe `invoice.paid` when a Coach Online subscription renews.
 * Idempotent: skips if a monthly plan was already sent within the last 20 days.
 */
export async function triggerMonthlyPlanBySubscription(
  subscriptionId: string,
  customerId?: string,
): Promise<boolean> {
  if (subscriptionId === "" && (customerId === undefined || customerId === "")) {
    return false;
  }

  const store = getStore(MEMBERS_STORE);
  const { blobs } = await store.list();

  for (const blob of blobs) {
    const member = (await store.get(blob.key, {
      type: "json",
    })) as CoachMemberRecord | null;
    if (member === null) continue;

    const matchesSub =
      subscriptionId !== "" && member.subscriptionId === subscriptionId;
    const matchesCustomer =
      customerId !== undefined &&
      customerId !== "" &&
      member.customerId === customerId;

    if (!matchesSub && !matchesCustomer) continue;

    member.status = "active";
    const lastPlanMs = Date.parse(member.lastPlanSentAt || member.activatedAt);
    const daysSincePlan = Number.isFinite(lastPlanMs)
      ? (Date.now() - lastPlanMs) / DAY_MS
      : 999;

    if (daysSincePlan < 20) {
      await saveCoachMember(member);
      return false;
    }

    return sendMonthlyPlanUpdateForMember(member);
  }

  return false;
}

export interface ProcessQueueResult {
  checked: number;
  replied: number;
  checkInsSent: number;
  monthlyPlansSent: number;
  deactivated: number;
  skipped: number;
  errors: number;
}

export async function processPendingCoachReplies(): Promise<ProcessQueueResult> {
  const result: ProcessQueueResult = {
    checked: 0,
    replied: 0,
    checkInsSent: 0,
    monthlyPlansSent: 0,
    deactivated: 0,
    skipped: 0,
    errors: 0,
  };

  const minutesRaw = Number(process.env.COACH_REPLY_DELAY_MINUTES ?? "");
  const hoursRaw = Number(process.env.COACH_REPLY_DELAY_HOURS ?? "");
  const delayMinutes =
    process.env.COACH_REPLY_DELAY_MINUTES !== undefined &&
    Number.isFinite(minutesRaw) &&
    minutesRaw >= 0
      ? minutesRaw
      : process.env.COACH_REPLY_DELAY_HOURS !== undefined &&
          Number.isFinite(hoursRaw) &&
          hoursRaw >= 0
        ? hoursRaw * 60
        : 30;
  const delayMs = delayMinutes * 60_000;

  const checkInDaysRaw = Number(process.env.COACH_CHECKIN_INTERVAL_DAYS ?? "7");
  const checkInDays =
    Number.isFinite(checkInDaysRaw) && checkInDaysRaw > 0 ? checkInDaysRaw : 7;
  const checkInMs = checkInDays * DAY_MS;

  const planDaysRaw = Number(process.env.COACH_PLAN_CYCLE_DAYS ?? "30");
  const planDays =
    Number.isFinite(planDaysRaw) && planDaysRaw > 0 ? planDaysRaw : 30;
  const planMs = planDays * DAY_MS;

  const store = getStore(MEMBERS_STORE);
  const { blobs } = await store.list();

  for (const blob of blobs) {
    result.checked += 1;
    try {
      const member = (await store.get(blob.key, {
        type: "json",
      })) as CoachMemberRecord | null;

      if (member === null || member.status !== "active") {
        result.skipped += 1;
        continue;
      }

      const nowMs = Date.now();
      const firstPending = member.pendingMessages[0];
      const hasReadyReply =
        firstPending !== undefined &&
        Number.isFinite(Date.parse(firstPending.receivedAt)) &&
        nowMs - Date.parse(firstPending.receivedAt) >= delayMs;

      const lastPlanRef = member.lastPlanSentAt || member.activatedAt;
      const dueForMonthlyPlan =
        Number.isFinite(Date.parse(lastPlanRef)) &&
        nowMs - Date.parse(lastPlanRef) >= planMs;

      const lastCheckInRef = member.lastCheckInAt || member.activatedAt;
      const dueForCheckIn =
        member.pendingMessages.length === 0 &&
        Number.isFinite(Date.parse(lastCheckInRef)) &&
        nowMs - Date.parse(lastCheckInRef) >= checkInMs;

      if (!hasReadyReply && !dueForMonthlyPlan && !dueForCheckIn) {
        result.skipped += 1;
        continue;
      }

      // Revalidate Stripe subscription before sending any message
      const active = await isSubscriptionActive(member.subscriptionId);
      if (!active) {
        member.status = "inactive";
        member.pendingMessages = [];
        await saveCoachMember(member);
        await sendTelegramMessage(
          member.chatId,
          "Hola, hemos visto que tu suscripción de Coach Online Social Gym no está activa en este momento. Cuando quieras retomar el seguimiento puedes reactivarla aquí: https://socialgym.club/pagar",
        );
        result.deactivated += 1;
        continue;
      }

      // 1. Reply to pending student messages first
      if (hasReadyReply && firstPending !== undefined) {
        const combinedText = member.pendingMessages
          .map((msg) => msg.text.trim())
          .filter((msg) => msg !== "")
          .join("\n\n");

        const reply = await generateCoachReply(member, combinedText);
        if (reply === null) {
          result.errors += 1;
          continue;
        }

        const sent = await sendTelegramMessage(member.chatId, reply);
        if (!sent) {
          result.errors += 1;
          continue;
        }

        const nowIso = new Date().toISOString();
        member.history = [
          ...member.history,
          { role: "user" as const, text: combinedText, at: firstPending.receivedAt },
          { role: "coach" as const, text: reply, at: nowIso },
        ].slice(-MAX_HISTORY_MESSAGES);
        member.pendingMessages = [];
        member.lastRepliedAt = nowIso;
        await saveCoachMember(member);
        result.replied += 1;
      }

      // 2. Monthly plan progression (Day 30+ since last plan)
      if (dueForMonthlyPlan) {
        const sentPlan = await sendMonthlyPlanUpdateForMember(member);
        if (sentPlan) {
          result.monthlyPlansSent += 1;
        } else {
          result.errors += 1;
        }
        continue;
      }

      // 3. Proactive weekly check-in (Day 7+ since last check-in)
      if (dueForCheckIn) {
        const checkInText = await generateWeeklyCheckIn(member);
        if (checkInText === null) {
          result.errors += 1;
          continue;
        }
        const sent = await sendTelegramMessage(member.chatId, checkInText);
        if (!sent) {
          result.errors += 1;
          continue;
        }
        const nowIso = new Date().toISOString();
        member.lastCheckInAt = nowIso;
        member.lastRepliedAt = nowIso;
        member.history = [
          ...member.history,
          { role: "coach" as const, text: checkInText, at: nowIso },
        ].slice(-MAX_HISTORY_MESSAGES);
        await saveCoachMember(member);
        result.checkInsSent += 1;
      }
    } catch (error) {
      console.error("Failed processing coach member", blob.key, error);
      result.errors += 1;
    }
  }

  return result;
}
