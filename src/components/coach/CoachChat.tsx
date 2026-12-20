"use client";

import Image from "next/image";

import { Link } from "@/i18n/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactElement,
} from "react";

import styles from "./CoachChat.module.css";

interface ChatMessage {
  id: string;
  role: "user" | "coach";
  text: string;
  at: string;
}

interface ChatState {
  coach: { id: string; name: string; role: string; photo: string } | null;
  messages: ChatMessage[];
  waiting: boolean;
  replyAt: number | null;
  delayMinutes: number;
  changeCoach?: boolean;
}

type Phase = "loading" | "ready" | "unauthorized" | "inactive" | "error";

const POLL_MS = 20_000;
const FAST_POLL_MS = 3_000;

const CHOICES = [
  {
    id: "dani",
    name: "Dani",
    role: "Entrenador",
    blurb: "Fuerza, HYROX y rendimiento.",
    photo: "/coach/dani.jpg",
  },
  {
    id: "lucia",
    name: "Lucía",
    role: "Entrenadora",
    blurb: "Fuerza, pérdida de grasa y hábitos.",
    photo: "/coach/lucia.jpg",
  },
] as const;

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("es-ES", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function CoachChat(): ReactElement {
  const [phase, setPhase] = useState<Phase>("loading");
  const [state, setState] = useState<ChatState | null>(null);
  const [picking, setPicking] = useState(false);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const listRef = useRef<HTMLDivElement | null>(null);
  const lastCount = useRef(0);

  const load = useCallback(async (): Promise<void> => {
    try {
      const response = await fetch("/api/coach/web/messages", {
        cache: "no-store",
      });
      if (response.status === 401) {
        setPhase("unauthorized");
        return;
      }
      if (response.status === 402) {
        setPhase("inactive");
        return;
      }
      if (!response.ok) {
        setPhase((current) => (current === "ready" ? current : "error"));
        return;
      }
      const data = (await response.json()) as ChatState;
      setState(data);
      setPhase("ready");
      if (data.coach === null) setPicking(true);
    } catch {
      setPhase((current) => (current === "ready" ? current : "error"));
    }
  }, []);

  // First load: exchange the access token (if any) for the session cookie.
  useEffect(() => {
    let cancelled = false;
    async function init(): Promise<void> {
      const url = new URL(window.location.href);
      const token = url.searchParams.get("t") ?? "";
      if (token !== "") {
        const response = await fetch("/api/coach/web/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token }),
        }).catch(() => null);
        url.searchParams.delete("t");
        window.history.replaceState(null, "", url.pathname + url.search);
        if (response !== null && response.status === 402) {
          if (!cancelled) setPhase("inactive");
          return;
        }
      }
      if (!cancelled) await load();
    }
    void init();
    return () => {
      cancelled = true;
    };
  }, [load]);

  // Polling (fast while waiting for a reply).
  const waiting = state?.waiting === true;
  useEffect(() => {
    if (phase !== "ready") return;
    const id = window.setInterval(
      () => {
        if (document.visibilityState === "visible") void load();
      },
      waiting && (state?.delayMinutes ?? 30) === 0 ? FAST_POLL_MS : POLL_MS,
    );
    return () => {
      window.clearInterval(id);
    };
  }, [load, phase, state?.delayMinutes, waiting]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setNow(Date.now());
    }, 15_000);
    return () => {
      window.clearInterval(id);
    };
  }, []);

  const count = state?.messages.length ?? 0;
  useEffect(() => {
    if (count !== lastCount.current && listRef.current) {
      listRef.current.scrollTo({
        top: listRef.current.scrollHeight,
        behavior: lastCount.current === 0 ? "auto" : "smooth",
      });
    }
    lastCount.current = count;
  }, [count, waiting]);

  async function choose(coachId: string): Promise<void> {
    setSending(true);
    try {
      const response = await fetch("/api/coach/web/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ coachId }),
      });
      if (response.ok) {
        setState((await response.json()) as ChatState);
        setPicking(false);
      }
    } finally {
      setSending(false);
    }
  }

  async function send(): Promise<void> {
    const text = input.trim();
    if (text === "" || sending) return;
    setSending(true);
    setInput("");
    // Optimistic bubble.
    setState((current) =>
      current === null
        ? current
        : {
            ...current,
            waiting: true,
            messages: [
              ...current.messages,
              {
                id: `tmp-${String(Date.now())}`,
                role: "user",
                text,
                at: new Date().toISOString(),
              },
            ],
          },
    );
    try {
      const response = await fetch("/api/coach/web/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      if (response.ok) {
        const data = (await response.json()) as ChatState;
        if (data.changeCoach === true) {
          setPicking(true);
          await load();
        } else {
          setState(data);
        }
      } else {
        await load();
      }
    } finally {
      setSending(false);
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>): void {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void send();
    }
  }

  if (phase === "loading") {
    return (
      <div className={styles.screen}>
        <p className={styles.notice}>Abriendo tu chat…</p>
      </div>
    );
  }

  if (phase !== "ready" || state === null) {
    const copy =
      phase === "inactive"
        ? {
            title: "Tu suscripción no está activa",
            body: "Reactiva tu Coach Online para volver a hablar con tu entrenador.",
          }
        : phase === "unauthorized"
          ? {
              title: "Abre el chat desde tu confirmación",
              body: "Entra con el botón «Abrir mi chat con tu coach» de la página de confirmación de tu pago. Si ya lo hiciste desde otro dispositivo, vuelve a pulsarlo aquí.",
            }
          : {
              title: "No hemos podido abrir el chat",
              body: "Inténtalo de nuevo en unos segundos.",
            };
    return (
      <div className={styles.screen}>
        <div className={styles.noticeCard}>
          <h1 className={styles.noticeTitle}>{copy.title}</h1>
          <p className={styles.noticeBody}>{copy.body}</p>
          <Link className={styles.primary} href="/pagar">
            Ver Coach Online
          </Link>
        </div>
      </div>
    );
  }

  const coach = state.coach;

  if (picking || coach === null) {
    return (
      <div className={styles.screen}>
        <div className={styles.picker}>
          <p className={styles.eyebrow}>Coach Online · Social Gym</p>
          <h1 className={styles.pickerTitle}>¿Con quién prefieres entrenar?</h1>
          <p className={styles.pickerLead}>
            Elige a tu entrenador o entrenadora. Puedes cambiar cuando quieras
            y conservamos todo lo que nos has contado.
          </p>
          <div className={styles.cards}>
            {CHOICES.map((choice) => (
              <button
                key={choice.id}
                type="button"
                className={styles.card}
                disabled={sending}
                onClick={() => {
                  void choose(choice.id);
                }}
              >
                <Image
                  className={styles.cardPhoto}
                  src={choice.photo}
                  alt={choice.name}
                  width={320}
                  height={320}
                  priority
                />
                <span className={styles.cardName}>{choice.name}</span>
                <span className={styles.cardRole}>{choice.role}</span>
                <span className={styles.cardBlurb}>{choice.blurb}</span>
              </button>
            ))}
          </div>
          {coach !== null ? (
            <button
              type="button"
              className={styles.link}
              onClick={() => {
                setPicking(false);
              }}
            >
              Volver al chat
            </button>
          ) : null}
        </div>
      </div>
    );
  }

  const replyAt = state.replyAt;
  const typing = waiting && (replyAt === null || now >= replyAt - 60_000);
  const minutesLeft =
    waiting && replyAt !== null ? Math.max(1, Math.ceil((replyAt - now) / 60_000)) : 0;

  return (
    <div className={styles.screen}>
      <div className={styles.chat}>
        <header className={styles.header}>
          <Image
            className={styles.avatar}
            src={coach.photo}
            alt={coach.name}
            width={88}
            height={88}
          />
          <div className={styles.headerText}>
            <p className={styles.name}>{coach.name}</p>
            <p className={styles.status}>
              {typing
                ? "escribiendo…"
                : `${coach.role.charAt(0).toUpperCase()}${coach.role.slice(1)} · Social Gym`}
            </p>
          </div>
          <button
            type="button"
            className={styles.link}
            onClick={() => {
              setPicking(true);
            }}
          >
            Cambiar de coach
          </button>
        </header>

        <div className={styles.messages} ref={listRef}>
          {state.messages.map((message) => (
            <div
              key={message.id}
              className={
                message.role === "user" ? styles.rowUser : styles.rowCoach
              }
            >
              <div
                className={
                  message.role === "user" ? styles.bubbleUser : styles.bubbleCoach
                }
              >
                <p className={styles.text}>{message.text}</p>
                <span className={styles.time}>{formatTime(message.at)}</span>
              </div>
            </div>
          ))}
          {typing ? (
            <div className={styles.rowCoach}>
              <div className={styles.bubbleCoach} aria-label="escribiendo">
                <span className={styles.dots}>
                  <i />
                  <i />
                  <i />
                </span>
              </div>
            </div>
          ) : null}
          {waiting && !typing ? (
            <p className={styles.hint}>
              {`${coach.name} te contestará en unos ${String(minutesLeft)} min.`}
            </p>
          ) : null}
        </div>

        <form
          className={styles.composer}
          onSubmit={(event) => {
            event.preventDefault();
            void send();
          }}
        >
          <textarea
            className={styles.input}
            value={input}
            rows={1}
            maxLength={2000}
            placeholder={`Escribe a ${coach.name}…`}
            onChange={(event) => {
              setInput(event.target.value);
            }}
            onKeyDown={onKeyDown}
          />
          <button
            type="submit"
            className={styles.send}
            disabled={sending || input.trim() === ""}
          >
            Enviar
          </button>
        </form>
      </div>
    </div>
  );
}
