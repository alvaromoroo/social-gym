type Props = { variant?: "light" | "dark"; size?: "sm" | "md"; locale?: string; className?: string };

function GoogleG({ s }: { s: number }) {
  return (
    <svg width={s} height={s} viewBox="0 0 48 48" aria-hidden>
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
    </svg>
  );
}

function Star({ s }: { s: number }) {
  return (
    <svg width={s} height={s} viewBox="0 0 20 20" aria-hidden>
      <path fill="#FBBC04" d="M10 1.5l2.6 5.3 5.9.9-4.25 4.1 1 5.85L10 14.9l-5.25 2.75 1-5.85L1.5 7.7l5.9-.9z"/>
    </svg>
  );
}

export function GoogleRatingBadge({ variant = "light", size = "md", locale = "es", className = "" }: Props) {
  const dark = variant === "dark";
  const g = size === "sm" ? 16 : 18;
  const st = size === "sm" ? 13 : 14;
  const label = locale === "en" ? "Verified Google reviews" : "Reseñas verificadas en Google";
  const base = dark
    ? "bg-white/[0.08] border border-white/15 backdrop-blur-sm text-white"
    : "bg-white border border-black/[0.08] shadow-[0_2px_10px_rgba(17,19,24,0.06)] text-[#111318]";
  return (
    <div
      className={"inline-flex items-center gap-2.5 rounded-full px-3.5 py-1.5 leading-none " + (size === "sm" ? "text-[12px] " : "text-[13px] ") + base + " " + className}
      role="img"
      aria-label={locale === "en" ? "4.9 out of 5 stars, verified Google reviews" : "4,9 de 5 estrellas, reseñas verificadas en Google"}
    >
      <GoogleG s={g} />
      <span className="inline-flex items-center gap-0.5 !bg-transparent !m-0 !border-0 !p-0 !rounded-none !shadow-none !whitespace-nowrap">
        {[0, 1, 2, 3, 4].map((i) => <Star key={i} s={st} />)}
      </span>
      <span className={"font-semibold tabular-nums !bg-transparent !m-0 !border-0 !p-0 !rounded-none !shadow-none !whitespace-nowrap " + (dark ? "text-white" : "text-[#111318]")}>{locale === "en" ? "4.9" : "4,9"}</span>
      <span className={"block h-3.5 w-px shrink-0 !m-0 !border-0 !p-0 !rounded-none !shadow-none !whitespace-nowrap " + (dark ? "bg-white/20" : "bg-black/10")} />
      <span className={"inline-flex items-center gap-1 font-medium !bg-transparent !m-0 !border-0 !p-0 !rounded-none !shadow-none !whitespace-nowrap " + (dark ? "text-white/85" : "text-[#3b3f47]")}>
        {label}
        <svg width="12" height="12" viewBox="0 0 20 20" aria-hidden><circle cx="10" cy="10" r="9" fill="#1A73E8"/><path d="M6 10.3l2.6 2.5L14 7.6" stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round"/></svg>
      </span>
    </div>
  );
}
