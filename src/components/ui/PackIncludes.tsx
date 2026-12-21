type Item = { title: string; detail: string };
type Props = { items: readonly Item[]; tone?: "light" | "dark" };

export function PackIncludes({ items, tone = "light" }: Props) {
  const dark = tone === "dark";
  return (
    <ul className="my-4 flex flex-col gap-2.5 p-0 text-left list-none">
      {items.map((it) => (
        <li key={it.title} className="flex items-start gap-2.5 text-[14px] leading-snug">
          <span
            aria-hidden
            className={"mt-[1px] inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full " + (dark ? "bg-[#FFED00] text-[#111318]" : "bg-[#6E4BF0] text-white")}
          >
            <svg width="11" height="11" viewBox="0 0 20 20" fill="none"><path d="M5 10.5l3.2 3.1L15 6.8" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"/></svg>
          </span>
          <span className={dark ? "text-white/75" : "text-[#4a4f59]"}>
            <strong className={"font-semibold " + (dark ? "text-white" : "text-[#111318]")}>{it.title}</strong>
            {" — "}{it.detail}
          </span>
        </li>
      ))}
    </ul>
  );
}
