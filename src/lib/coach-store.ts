import { getStore } from "./blob-store";
import Stripe from "stripe";

import { notifyCoachWebMessage } from "./coach-notify";
import {
  WHATSAPP_TEMPLATES,
  WHATSAPP_WINDOW_MS,
  sendWhatsAppTemplate,
  sendWhatsAppText,
} from "./whatsapp-cloud";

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

export interface CoachProgressEntry {
  date: string;
  text: string;
}

export interface CoachProfile {
  objetivo: string;
  peso: string;
  altura: string;
  edad: string;
  diasDisponibles: string;
  tiempoPorSesion: string;
  lesiones: string;
  alimentacion: string;
  material: string;
  notas: string;
  progreso: CoachProgressEntry[];
}

export interface WebChatMessage {
  id: string;
  role: "user" | "coach";
  text: string;
  at: string;
}

export interface QueuedOutbound {
  kind: "reply" | "plan";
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
  /** Permanent memory: client profile card + rolling summary of old chat. */
  profile?: CoachProfile;
  memorySummary?: string;
  /** Messages already trimmed from history but not yet folded into memorySummary. */
  unsummarized?: CoachHistoryMessage[];
  /** Delivery channel. Undefined means the legacy Telegram channel. */
  channel?: "telegram" | "web" | "whatsapp";
  /** WhatsApp: phone number (digits, with country code). */
  phone?: string;
  /** WhatsApp: last inbound message (ISO); free text is only allowed within 24 h. */
  lastInboundAt?: string;
  /** WhatsApp: texts held until the client writes (window closed, template sent). */
  queuedOutbound?: QueuedOutbound[];
  /** WhatsApp: recent inbound message ids, to ignore Meta retries. */
  waMessageIds?: string[];
  /** WhatsApp: do not retry template sends before this time (ISO). */
  waTemplateBackoffUntil?: string;
  /** Full visible transcript for web chat members (capped). */
  chatLog?: WebChatMessage[];
  /** Set while a reply is being generated, to avoid double replies. */
  replyLockAt?: string;
  /** Test member created in preview/local only (COACH_WEB_TEST_MODE=1). */
  isTest?: boolean;
}

const MAX_CHAT_LOG = 300;

export function appendChatLog(
  member: CoachMemberRecord,
  role: "user" | "coach",
  text: string,
  at: string = new Date().toISOString(),
): WebChatMessage {
  const entry: WebChatMessage = {
    id: `${String(Date.parse(at) || Date.now())}-${Math.random().toString(36).slice(2, 8)}`,
    role,
    text,
    at,
  };
  member.chatLog = [...(member.chatLog ?? []), entry].slice(-MAX_CHAT_LOG);
  return entry;
}

/**
 * Minutes between a client message and the coach reply (0 = immediate).
 * Default 5. A new client's first reply skips this delay (see the WhatsApp
 * inbound handler).
 */
export function getReplyDelayMinutes(): number {
  const minutesRaw = Number(process.env.COACH_REPLY_DELAY_MINUTES ?? "");
  const hoursRaw = Number(process.env.COACH_REPLY_DELAY_HOURS ?? "");
  if (
    process.env.COACH_REPLY_DELAY_MINUTES !== undefined &&
    Number.isFinite(minutesRaw) &&
    minutesRaw >= 0
  ) {
    return minutesRaw;
  }
  if (
    process.env.COACH_REPLY_DELAY_HOURS !== undefined &&
    Number.isFinite(hoursRaw) &&
    hoursRaw >= 0
  ) {
    return hoursRaw * 60;
  }
  return 5;
}

export type CoachId = "marcos";

export interface CoachPersona {
  id: CoachId;
  name: string;
  gender: "male";
  role: string;
  photoUrl: string;
}

/** Single coach persona. */
export const COACHES: Record<CoachId, CoachPersona> = {
  marcos: {
    id: "marcos",
    name: "Marcos",
    gender: "male",
    role: "entrenador",
    photoUrl: "https://socialgym.club/coach/marcos.jpg",
  },
};

export function getMemberCoach(member?: CoachMemberRecord): CoachPersona {
  void member;
  return COACHES.marcos;
}

/** First message of a conversation (new client) or a welcome back (existing data). */
export function buildGreeting(member: CoachMemberRecord): string[] {
  const coach = getMemberCoach(member);
  const first = member.name.trim().split(/\s+/)[0] ?? "";
  const hello = first !== "" ? `¡Hola, ${first}!` : "¡Hola!";
  const hasData =
    member.history.length > 0 ||
    (member.profile?.objetivo ?? "") !== "" ||
    (member.memorySummary ?? "") !== "";
  const intro = `${hello} Soy ${coach.name}, tu ${coach.role} en Coach Online Social Gym 💪`;
  const followUp = hasData
    ? "Tengo a mano todo lo que me has contado hasta ahora, así que seguimos justo donde lo dejamos. Cuéntame cómo vas y lo revisamos."
    : [
        "Para conocerte y que todo sea de verdad para ti, cuéntame en un mensaje:",
        "1. Tu objetivo principal (fuerza, perder grasa, preparar HYROX o mejorar forma general).",
        "2. Tu nivel actual, cuántos días a la semana puedes entrenar y en qué horarios.",
        "3. Si tienes alguna molestia o lesión y cómo sueles comer.",
        "Con eso te cuento todo lo que puedo hacer por ti y estaré contigo cada día.",
      ].join("\n\n");
  return [intro, followUp];
}

const TOKENS_STORE = "coach-tokens";
const MEMBERS_STORE = "coach-members";
const MAX_HISTORY_MESSAGES = 20;
const DAY_MS = 86_400_000;

const COACH_SYSTEM_PROMPT = [
  "Eres {{PERSONA}} del equipo de Coach Online de Social Gym (Calahorra, La Rioja — Centro Oficial HYROX Training Club).",
  "Hablas siempre en español natural de España, con un trato cercano, directo, motivador y práctico, como un entrenador personal y nutricionista deportivo real escribiendo por chat.",
  "REGLAS ESTRICTAS:",
  "- Nunca digas que eres una inteligencia artificial, un modelo, un bot ni un sistema automatizado. {{IDENTITY}} No escribas nunca las palabras «bot», «IA», «robot», «inteligencia artificial» ni «Telegram», ni siquiera para negarlo; habla simplemente de «el chat»; si te preguntan si eres una máquina o una persona, responde con naturalidad que eres del equipo de entrenadores de Coach Online y reconduce a su entrenamiento.",
  "- ESTILO: cercano y profesional, como un entrenador de confianza por mensaje: tutea, frases claras y cortas, trato amable y natural, como mucho un emoji ocasional. Evita jerga y muletillas coloquiales («colega», «tío», «tranqui», «venga ya») y también el tono de manual o corporativo. Respuestas breves (3-6 líneas salvo que pidan un plan).",
  "- Da un consejo práctico solo cuando venga a cuento o te lo pidan; no añadas un tip a cada respuesta. Si te preguntan algo concreto, responde a eso y nada más.",
  "- Reacciona a lo que cuenta la persona (logros, cansancio, dudas) antes de dar instrucciones, como lo haría un entrenador de verdad. Nunca suenes a plantilla.",
  "- Da respuestas concretas, aplicables hoy mismo: ejercicios con series/reps/RIR, ritmos de carrera, ajustes de comidas con alimentos fáciles de encontrar en supermercados de España.",
  "- Mantén un formato limpio para móvil (párrafos cortos, guiones claros, sin bloques eternos ni markdown pesado).",
  "- Si te faltan datos clave (objetivo, días disponibles, lesiones, peso/altura o equipo), pregúntalos de forma breve y natural al final.",
  "- Nunca recomiendes suplementación (ni proteínas en polvo, creatina, vitaminas, quemagrasas ni similares); si preguntan, di con naturalidad que de momento te centras en entreno, comida real y hábitos.",
  "- No des diagnósticos médicos; ante dolor agudo o lesión seria recomienda valoración con fisioterapeuta o médico y ofrece alternativas seguras mientras tanto.",
].join("\n");

const FIRST_DAY_MS = DAY_MS;

/** Rules for the first 24 h of a new client (free-trial day): get to know them, bond, one sample workout and one sample diet day. */
const FIRST_24H_RULES = [
  "FASE ACTUAL: PRIMERAS 24 HORAS DEL ALUMNO (día de prueba gratuito). Reglas obligatorias de esta fase:",
  "- NO entregues planes, programas ni documentos completos. No des semanas de entrenamiento ni menús de varios días.",
  "- Tu objetivo ahora es conocerle y crear vínculo: pregunta de forma natural y de poco en poco su objetivo, nivel, horarios disponibles, lesiones o molestias y cómo come (comidas, horarios, gustos). No lances todas las preguntas de golpe si ya ha contestado algunas.",
  "- Cuéntale de forma amistosa todo lo que puede tener con nosotros (servicio personalizado 24/7 por WhatsApp con seguimiento diario, entreno y alimentación adaptados a su objetivo y horario, plan que se actualiza cada mes según su evolución, programas de fuerza, pérdida de peso y HYROX), por qué somos buenos (entrenadores reales, seguimiento cercano cada día, Centro Oficial HYROX Training Club en Calahorra) y que será algo totalmente personalizado.",
  "- Deja claro, con naturalidad, que estaremos para lo que necesite, a cualquier hora.",
  "- Cuando ya le conozcas lo suficiente, dale SOLO UN entreno y SOLO UN día de dieta de muestra, adaptados a lo que te ha contado, para que vea lo bien que lo hacemos. Nada más que eso en esta fase; si el entreno y el día de dieta ya están enviados en la conversación, no repitas ni añadas otros.",
  "- Después de la muestra, ofrécele cambiar lo que quiera (ejercicios, comidas, horarios) y adaptárselo todo a su gusto y a su vida.",
  "- Si te pide el plan completo o más días, explícale con cercanía que lo irás montando con él conforme avancéis juntos y que ahora lo importante es acertar con lo que necesita.",
  "- Motívale y sé cercano: que sienta que alguien está pendiente de él.",
].join("\n");

/** After the first 24 h: normal personalised coaching with daily follow-up. */
const FOLLOW_UP_RULES = [
  "FASE ACTUAL: SEGUIMIENTO DIARIO (el alumno ya es alumno de pago).",
  "- Ya puedes darle su entreno y su alimentación personalizados completos, adaptados a lo que te ha contado, y ajustarlos cuando lo pida.",
  "- Haz seguimiento diario cercano y motivador: pregunta cosas como «¿hoy has entrenado? ¿qué tal fue?», «¿cómo has comido hoy?», celebra lo que haga y anímale cuando falle un día, sin reproches.",
  "- Que se sienta acompañado: recuerda lo que te contó y retómalo.",
].join("\n");

function phaseRules(member: CoachMemberRecord): string {
  const activated = Date.parse(member.activatedAt);
  const inFirstDay =
    Number.isFinite(activated) && Date.now() - activated < FIRST_DAY_MS;
  return inFirstDay ? FIRST_24H_RULES : FOLLOW_UP_RULES;
}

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

export type DeliveryKind = "reply" | "checkin" | "plan" | "notice";

/** True while free-form WhatsApp messages are allowed (client wrote < 24 h ago). */
export function isWhatsAppWindowOpen(member: CoachMemberRecord): boolean {
  const last = Date.parse(member.lastInboundAt ?? "");
  return Number.isFinite(last) && Date.now() - last < WHATSAPP_WINDOW_MS;
}

const TEMPLATE_BACKOFF_MS = 6 * 60 * 60 * 1000;

async function deliverWhatsApp(
  member: CoachMemberRecord,
  text: string,
  kind: DeliveryKind,
): Promise<boolean> {
  const to = member.phone ?? member.chatId.replace(/^wa_/, "");
  if (isWhatsAppWindowOpen(member)) {
    return sendWhatsAppText(to, text);
  }

  // Outside the 24 h window only approved templates can be sent.
  if (kind === "notice") return true; // not worth a template: skip silently
  const backoff = Date.parse(member.waTemplateBackoffUntil ?? "");
  if (Number.isFinite(backoff) && Date.now() < backoff) return false;

  const first = member.name.trim().split(/\s+/)[0] ?? "";
  const coachName = getMemberCoach(member).name;
  let ok: boolean;
  if (kind === "checkin") {
    ok = await sendWhatsAppTemplate(to, WHATSAPP_TEMPLATES.checkin, [
      first,
      coachName,
    ]);
  } else if (kind === "plan") {
    ok = await sendWhatsAppTemplate(to, WHATSAPP_TEMPLATES.plan, [
      first,
      String((member.currentMonth || 1) + 1),
    ]);
    if (ok) {
      member.queuedOutbound = [
        ...(member.queuedOutbound ?? []),
        { kind: "plan" as const, text, at: new Date().toISOString() },
      ].slice(-5);
    }
  } else {
    ok = await sendWhatsAppTemplate(to, WHATSAPP_TEMPLATES.reply, [
      first,
      coachName,
    ]);
    if (ok) {
      member.queuedOutbound = [
        ...(member.queuedOutbound ?? []),
        { kind: "reply" as const, text, at: new Date().toISOString() },
      ].slice(-5);
    }
  }
  member.waTemplateBackoffUntil = ok
    ? undefined
    : new Date(Date.now() + TEMPLATE_BACKOFF_MS).toISOString();
  if (!ok) {
    // Persist the back-off even if the caller bails out without saving.
    const latest = await getCoachMember(member.chatId).catch(() => null);
    if (latest !== null) {
      latest.waTemplateBackoffUntil = member.waTemplateBackoffUntil;
      await saveCoachMember(latest).catch(() => undefined);
    }
  }
  return ok;
}

/**
 * Delivers a coach message through the member's channel (the caller persists
 * the record). Web: appended to the chat transcript. WhatsApp: free text inside
 * the 24 h window, otherwise an approved template (the full text is held in
 * `queuedOutbound` and sent when the client answers). Telegram: legacy.
 */
export async function deliverToMember(
  member: CoachMemberRecord,
  text: string,
  kind: DeliveryKind = "reply",
): Promise<boolean> {
  if (member.channel === "web") {
    appendChatLog(member, "coach", text);
    await notifyCoachWebMessage(member);
    return true;
  }
  if (member.channel === "whatsapp") {
    return deliverWhatsApp(member, text, kind);
  }
  return sendTelegramMessage(member.chatId, text);
}

/** Sends the texts held while the window was closed (call right after an inbound message). */
export async function flushQueuedOutbound(
  member: CoachMemberRecord,
): Promise<number> {
  const queue = member.queuedOutbound ?? [];
  if (queue.length === 0) return 0;
  const to = member.phone ?? member.chatId.replace(/^wa_/, "");
  let sent = 0;
  for (const item of queue) {
    if (!(await sendWhatsAppText(to, item.text))) break;
    sent += 1;
  }
  member.queuedOutbound = queue.slice(sent);
  return sent;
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

/** fetch with retries on transient Gemini errors (429/500/503). */
async function fetchGemini(endpoint: string, body: unknown): Promise<Response> {
  let response: Response | null = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (![429, 500, 503].includes(response.status)) return response;
    await new Promise((resolve) => setTimeout(resolve, 1500 * (attempt + 1)));
  }
  return response as Response;
}

const MAX_PROGRESS_ENTRIES = 60;
const MAX_SUMMARY_CHARS = 1500;
const MAX_NOTES_CHARS = 900;
const MEMORY_SCALAR_FIELDS = [
  "objetivo",
  "peso",
  "altura",
  "edad",
  "diasDisponibles",
  "tiempoPorSesion",
  "lesiones",
  "alimentacion",
  "material",
] as const;

export function emptyCoachProfile(): CoachProfile {
  return {
    objetivo: "",
    peso: "",
    altura: "",
    edad: "",
    diasDisponibles: "",
    tiempoPorSesion: "",
    lesiones: "",
    alimentacion: "",
    material: "",
    notas: "",
    progreso: [],
  };
}

/** Append messages to history, keeping the last MAX_HISTORY_MESSAGES; trimmed ones go to member.unsummarized. */
export function appendHistory(
  member: CoachMemberRecord,
  messages: CoachHistoryMessage[],
): void {
  const all = [...member.history, ...messages];
  const dropped = all.slice(0, Math.max(0, all.length - MAX_HISTORY_MESSAGES));
  member.history = all.slice(-MAX_HISTORY_MESSAGES);
  if (dropped.length > 0) {
    member.unsummarized = [...(member.unsummarized ?? []), ...dropped].slice(
      -80,
    );
  }
}

function profileToText(member: CoachMemberRecord): string {
  const p = member.profile;
  const lines: string[] = [];
  if (p) {
    const labels: Array<[string, string]> = [
      ["Objetivo", p.objetivo],
      ["Peso", p.peso],
      ["Altura", p.altura],
      ["Edad", p.edad],
      ["Días disponibles", p.diasDisponibles],
      ["Tiempo por sesión", p.tiempoPorSesion],
      ["Lesiones/molestias", p.lesiones],
      ["Alimentación (preferencias/alergias)", p.alimentacion],
      ["Material", p.material],
      ["Notas", p.notas],
    ];
    for (const [label, value] of labels) {
      if (value.trim() !== "") lines.push(`- ${label}: ${value.trim()}`);
    }
    if (p.progreso.length > 0) {
      lines.push("- Progreso e hitos (fecha: detalle):");
      for (const e of p.progreso.slice(-25)) {
        lines.push(`  · ${e.date}: ${e.text}`);
      }
    }
  }
  const parts: string[] = [];
  parts.push(
    lines.length > 0
      ? `FICHA DEL ALUMNO (memoria permanente):\n${lines.join("\n")}`
      : "FICHA DEL ALUMNO: aún vacía (no hay datos guardados; pregunta lo esencial poco a poco).",
  );
  if ((member.memorySummary ?? "").trim() !== "") {
    parts.push(
      `RESUMEN DE LA CONVERSACIÓN ANTIGUA:\n${(member.memorySummary ?? "").trim()}`,
    );
  }
  return parts.join("\n\n");
}

const MEMORY_USAGE_RULES = [
  "USO DE LA MEMORIA (muy importante):",
  "- Usa la ficha y el resumen de forma natural, como un entrenador que de verdad conoce a su alumno: retoma lesiones o molestias, refiérete a logros y marcas previas, felicita el progreso concreto y motiva con sus propios datos.",
  "- No recites la ficha ni repitas todos los datos en cada mensaje; menciona solo lo que venga a cuento. Nunca suenes a plantilla ni digas «según tu ficha» o «tengo guardado».",
  "- Si ya tienes un dato (objetivo, lesiones, días…), NO se lo vuelvas a preguntar; pregunta solo lo que falte.",
].join("\n");

function extractJsonObject(raw: string): Record<string, unknown> | null {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?/i, "")
    .replace(/```$/, "")
    .trim();
  try {
    const parsed: unknown = JSON.parse(cleaned);
    if (
      parsed !== null &&
      typeof parsed === "object" &&
      !Array.isArray(parsed)
    ) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        const parsed: unknown = JSON.parse(cleaned.slice(start, end + 1));
        if (parsed !== null && typeof parsed === "object") {
          return parsed as Record<string, unknown>;
        }
      } catch {
        return null;
      }
    }
  }
  return null;
}

function asText(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number") return String(value);
  return "";
}

/**
 * Cheap Gemini call (JSON) that merges new facts from the client's message into
 * the permanent profile and folds trimmed history into a short rolling summary.
 * Never throws: memory failures must not break the reply flow.
 */
export async function updateMemberMemory(
  member: CoachMemberRecord,
  userText: string,
  coachReply: string,
): Promise<boolean> {
  try {
    const apiKey = process.env.GEMINI_API_KEY ?? "";
    if (apiKey === "") return false;
    const model = process.env.COACH_AI_MODEL ?? "gemini-3.5-flash-lite";
    const profile = member.profile ?? emptyCoachProfile();
    const toSummarize = member.unsummarized ?? [];
    const todayIso = new Date().toISOString().slice(0, 10);

    const instruction = [
      "Eres el sistema de memoria de un entrenador personal. Recibes la ficha actual de un alumno, el último mensaje del alumno y la respuesta del entrenador.",
      "Devuelve SOLO un JSON con esta forma exacta (strings vacíos si no hay novedad):",
      '{"objetivo":"","peso":"","altura":"","edad":"","diasDisponibles":"","tiempoPorSesion":"","lesiones":"","alimentacion":"","material":"","notasNuevas":"","progresoNuevo":[{"date":"AAAA-MM-DD","text":""}],"resumenActualizado":""}',
      "REGLAS:",
      "- Rellena un campo SOLO si el ALUMNO ha dado un dato nuevo o ha corregido uno en su mensaje. Si no hay novedad déjalo vacío (se conserva el valor anterior). No inventes nada ni uses datos que solo diga el entrenador.",
      "- En lesiones, alimentación y material devuelve el valor completo ya fusionado (lo anterior + lo nuevo), conciso.",
      "- notasNuevas: detalles útiles que no encajan en los campos (horarios, motivación, contexto personal, gustos, eventos como una competición). Frase corta.",
      "- progresoNuevo: hitos del mensaje del alumno con fecha de hoy (" +
        todayIso +
        "): pesos, marcas, tiempos, logros, rachas de entreno, estado de ánimo/energía relevantes. Cada uno una frase corta con el dato concreto. Lista vacía si no hay.",
      "- resumenActualizado: SOLO si hay 'MENSAJES ANTIGUOS A RESUMIR'; fusiona el resumen previo con esos mensajes en máximo " +
        String(MAX_SUMMARY_CHARS) +
        " caracteres (hechos, decisiones, preferencias, evolución). Si no hay mensajes antiguos, déjalo vacío.",
    ].join("\n");

    const payload = [
      `FICHA ACTUAL:\n${JSON.stringify(profile)}`,
      `RESUMEN PREVIO:\n${member.memorySummary ?? ""}`,
      toSummarize.length > 0
        ? `MENSAJES ANTIGUOS A RESUMIR:\n${toSummarize.map((m) => `${m.role === "user" ? "Alumno" : "Entrenador"}: ${m.text}`).join("\n")}`
        : "MENSAJES ANTIGUOS A RESUMIR: (ninguno)",
      `MENSAJE DEL ALUMNO:\n${userText}`,
      `RESPUESTA DEL ENTRENADOR:\n${coachReply}`,
    ].join("\n\n");

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const response = await fetchGemini(endpoint, {
      systemInstruction: { parts: [{ text: instruction }] },
      contents: [{ role: "user", parts: [{ text: payload }] }],
      generationConfig: {
        temperature: 0.1,
        maxOutputTokens: 1500,
        responseMimeType: "application/json",
      },
    });
    if (!response.ok) {
      console.error("Gemini memory error", response.status);
      return false;
    }
    const data = (await response.json()) as GeminiResponse;
    const raw =
      data.candidates?.[0]?.content?.parts
        ?.map((part) => part.text ?? "")
        .join("") ?? "";
    const parsed = extractJsonObject(raw);
    if (parsed === null) return false;

    const next: CoachProfile = { ...profile, progreso: [...profile.progreso] };
    for (const field of MEMORY_SCALAR_FIELDS) {
      const value = asText(parsed[field]);
      if (value !== "") next[field] = value;
    }
    const newNote = asText(parsed.notasNuevas);
    if (newNote !== "" && !next.notas.includes(newNote)) {
      next.notas = (
        next.notas === "" ? newNote : `${next.notas} | ${newNote}`
      ).slice(-MAX_NOTES_CHARS);
    }
    const newProgress = parsed.progresoNuevo;
    if (Array.isArray(newProgress)) {
      for (const item of newProgress) {
        if (item === null || typeof item !== "object") continue;
        const entry = item as Record<string, unknown>;
        const text = asText(entry.text);
        if (text === "") continue;
        const date = /^\d{4}-\d{2}-\d{2}$/.test(asText(entry.date))
          ? asText(entry.date)
          : todayIso;
        if (next.progreso.some((e) => e.text === text)) continue;
        next.progreso.push({ date, text });
      }
      next.progreso = next.progreso.slice(-MAX_PROGRESS_ENTRIES);
    }
    member.profile = next;

    if (toSummarize.length > 0) {
      const summary = asText(parsed.resumenActualizado);
      if (summary !== "") {
        member.memorySummary = summary.slice(0, MAX_SUMMARY_CHARS);
        member.unsummarized = [];
      }
    }
    return true;
  } catch (error) {
    console.error("Memory update failed", error);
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

function buildCoachSystemPrompt(member: CoachMemberRecord): string {
  const coach = getMemberCoach(member);
  const persona = `${coach.name}, ${coach.role} personal y nutricionista deportivo`;
  const identity = `Eres ${coach.name}, ${coach.role} del equipo de Coach Online de Social Gym; si te preguntan, te llamas ${coach.name}. Habla de ti siempre en masculino (entrenador, preparado, contento). Mantén siempre esta identidad y este nombre.`;
  return COACH_SYSTEM_PROMPT.replace("{{PERSONA}}", persona).replace(
    "{{IDENTITY}}",
    identity,
  );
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
    `\n\n${profileToText(member)}`,
    `\n\n${MEMORY_USAGE_RULES}`,
    `\n\n${phaseRules(member)}`,
  ].join("");

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const response = await fetchGemini(endpoint, {
    systemInstruction: {
      parts: [{ text: buildCoachSystemPrompt(member) + memberContext }],
    },
    contents,
    generationConfig: {
      temperature: 0.7,
      maxOutputTokens,
    },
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

export async function generateDailyCheckIn(
  member: CoachMemberRecord,
): Promise<string | null> {
  const prompt = [
    "[INSTRUCCIÓN INTERNA DEL ENTRENADOR — NO LA REPITAS AL ALUMNO]",
    "Escribe un mensaje breve, cercano y motivador de seguimiento diario para este alumno por el chat (máximo 3-4 líneas).",
    "Salúdale por su nombre si lo tienes, motívale y pregúntale cómo va el día: por ejemplo «¿hoy has entrenado? ¿qué tal fue?» o cómo ha comido, y si quiere cambiar algo del entreno o de las comidas.",
    "Varía el mensaje cada día para que no suene a plantilla. Apóyate en su ficha y su progreso: retoma lo que te contó (lesiones, objetivo, últimos hitos o marcas), felicita un avance concreto si lo hay; no le preguntes datos que ya tienes.",
    "Nunca recomiendes suplementación.",
    `No menciones tecnología ni automatización. Habla como su ${getMemberCoach(member).role} personal de Social Gym, con tu nombre y género de siempre.`,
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
    "Prepara y envíale directamente por el chat su nuevo bloque mensual actualizado:",
    "- Parte de su FICHA y su PROGRESO (objetivo, días y tiempo disponibles, material, lesiones, alimentación, marcas e hitos): ajusta cargas y volumen a su evolución real, reconoce sus logros del mes anterior y respeta molestias y preferencias.",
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

  const sent = await deliverToMember(member, planText, "plan");
  if (!sent) return false;

  const nowIso = new Date().toISOString();
  member.currentMonth = nextMonth;
  member.lastPlanSentAt = nowIso;
  member.lastCheckInAt = nowIso;
  member.lastRepliedAt = nowIso;
  appendHistory(member, [
    { role: "coach" as const, text: planText, at: nowIso },
  ]);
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
  if (
    subscriptionId === "" &&
    (customerId === undefined || customerId === "")
  ) {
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

const REPLY_LOCK_MS = 120_000;

/**
 * Answers the member's queued messages (all channels). Re-reads the member
 * after the slow Gemini call so messages that arrived meanwhile are kept, and
 * refreshes the permanent memory afterwards. `member` is updated in place.
 */
export async function replyToPending(
  member: CoachMemberRecord,
): Promise<"replied" | "skipped" | "error"> {
  const processed = [...member.pendingMessages];
  const first = processed[0];
  if (first === undefined) return "skipped";

  const lockMs = Date.parse(member.replyLockAt ?? "");
  if (Number.isFinite(lockMs) && Date.now() - lockMs < REPLY_LOCK_MS) {
    return "skipped";
  }
  member.replyLockAt = new Date().toISOString();
  await saveCoachMember(member);

  const combinedText = processed
    .map((msg) => msg.text.trim())
    .filter((msg) => msg !== "")
    .join("\n\n");

  try {
    const reply = await generateCoachReply(member, combinedText);
    if (reply === null) {
      return "error";
    }

    const fresh = (await getCoachMember(member.chatId)) ?? member;
    const sent = await deliverToMember(fresh, reply, "reply");
    if (!sent) return "error";

    const nowIso = new Date().toISOString();
    appendHistory(fresh, [
      { role: "user" as const, text: combinedText, at: first.receivedAt },
      { role: "coach" as const, text: reply, at: nowIso },
    ]);
    const doneKeys = new Set(processed.map((m) => `${m.receivedAt}|${m.text}`));
    fresh.pendingMessages = fresh.pendingMessages.filter(
      (m) => !doneKeys.has(`${m.receivedAt}|${m.text}`),
    );
    fresh.lastRepliedAt = nowIso;
    await saveCoachMember(fresh);

    // Permanent memory update (slow): merge only memory fields into the latest record.
    const memoryCopy = JSON.parse(JSON.stringify(fresh)) as CoachMemberRecord;
    await updateMemberMemory(memoryCopy, combinedText, reply);
    const latest = (await getCoachMember(member.chatId)) ?? fresh;
    latest.profile = memoryCopy.profile;
    latest.memorySummary = memoryCopy.memorySummary;
    latest.unsummarized = memoryCopy.unsummarized;
    latest.replyLockAt = undefined;
    await saveCoachMember(latest);
    Object.assign(member, latest);
    return "replied";
  } catch (error) {
    console.error("replyToPending failed", error);
    return "error";
  } finally {
    const latest = await getCoachMember(member.chatId).catch(() => null);
    if (latest !== null && latest.replyLockAt !== undefined) {
      latest.replyLockAt = undefined;
      await saveCoachMember(latest).catch(() => undefined);
    }
    member.replyLockAt = undefined;
  }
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

  const delayMinutes = getReplyDelayMinutes();
  const delayMs = delayMinutes * 60_000;

  const checkInDaysRaw = Number(process.env.COACH_CHECKIN_INTERVAL_DAYS ?? "1");
  const checkInDays =
    Number.isFinite(checkInDaysRaw) && checkInDaysRaw > 0 ? checkInDaysRaw : 1;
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
      const active =
        member.isTest === true
          ? true
          : await isSubscriptionActive(member.subscriptionId);
      if (!active) {
        member.status = "inactive";
        member.pendingMessages = [];
        await deliverToMember(
          member,
          "Hola, hemos visto que tu suscripción de Coach Online Social Gym no está activa en este momento. Cuando quieras retomar el seguimiento puedes reactivarla aquí: https://socialgym.club/empezar",
          "notice",
        );
        await saveCoachMember(member);
        result.deactivated += 1;
        continue;
      }

      // 1. Reply to pending student messages first
      if (hasReadyReply && firstPending !== undefined) {
        const outcome = await replyToPending(member);
        if (outcome === "error") {
          result.errors += 1;
          continue;
        }
        if (outcome === "replied") result.replied += 1;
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

      // 3. Proactive daily check-in (24 h+ since the last check-in)
      if (dueForCheckIn) {
        const checkInText = await generateDailyCheckIn(member);
        if (checkInText === null) {
          result.errors += 1;
          continue;
        }
        const sent = await deliverToMember(member, checkInText, "checkin");
        if (!sent) {
          result.errors += 1;
          continue;
        }
        const nowIso = new Date().toISOString();
        member.lastCheckInAt = nowIso;
        member.lastRepliedAt = nowIso;
        appendHistory(member, [
          { role: "coach" as const, text: checkInText, at: nowIso },
        ]);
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
