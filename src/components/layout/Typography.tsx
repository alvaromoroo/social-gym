"use client";

import { useEffect } from "react";

const NB = "\u00a0";
const UNITS =
  "€|%|días|día|dia|dias|semanas?|meses|mes|minutos?|min|años?|horas?|h|accesos|sesiones|clases?";
const NUMERIC = new RegExp(
  "(\\d)[ \\t\\r\\n]+(" + UNITS + ")(?![\\p{L}\\p{N}])",
  "giu",
);
const UNIT_START = new RegExp("^(?:" + UNITS + ")(?![\\p{L}\\p{N}])", "iu");
const SMALL = new Set(
  "el la los las un una unos unas de del a al en con para por sin y o e tu tus su sus".split(
    " ",
  ),
);

function cleanWord(word: string): string {
  return word.replace(/^[¿¡«(]+/u, "").toLocaleLowerCase("es");
}

function blockOf(element: Element): Element | null {
  let current: Element | null = element;
  while (current && current !== document.body) {
    const display = getComputedStyle(current).display;
    if (display !== "inline" && display !== "contents") break;
    current = current.parentElement;
  }
  return current;
}

/** Mantiene juntos precios, duraciones y artículos o preposiciones de los títulos. */
export function Typography(): null {
  useEffect(() => {
    let timer = 0;

    function fitHeading(heading: HTMLElement): void {
      const width = heading.clientWidth;
      if (!width || !heading.offsetWidth) return;
      const style = getComputedStyle(heading);
      const available =
        width -
        (Number.parseFloat(style.paddingLeft) || 0) -
        (Number.parseFloat(style.paddingRight) || 0);
      if (available <= 0) return;

      const scale =
        heading.getBoundingClientRect().width / heading.offsetWidth || 1;
      let widest = 0;
      const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
      let current: Node | null;
      while ((current = walker.nextNode())) {
        const text = current as Text;
        if (!text.parentElement || text.parentElement.closest("svg")) continue;
        // Only groups created by this component or containing non-breaking spaces.
        const re = /[^ \t\r\n]*\u00a0[^ \t\r\n]*/gu;
        let match: RegExpExecArray | null;
        while ((match = re.exec(text.data))) {
          if (!match[0]) continue;
          const range = document.createRange();
          range.setStart(text, match.index);
          range.setEnd(text, match.index + match[0].length);
          const measured = range.getBoundingClientRect().width / scale;
          if (measured > widest) widest = measured;
        }
      }

      if (widest > available + 1) {
        for (let step = 0; step < 4; step++) {
          const currentWidth = heading.clientWidth;
          const fontSize = Number.parseFloat(
            getComputedStyle(heading).fontSize,
          );
          const initial = Number.parseFloat(
            heading.dataset.typoBase || String(fontSize),
          );
          let actual = 0;
          const w = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
          let n: Node | null;
          while ((n = w.nextNode())) {
            const text = n as Text;
            const re = /[^ \t\r\n]*\u00a0[^ \t\r\n]*/gu;
            let match: RegExpExecArray | null;
            while ((match = re.exec(text.data))) {
              if (!match[0]) continue;
              const range = document.createRange();
              range.setStart(text, match.index);
              range.setEnd(text, match.index + match[0].length);
              actual = Math.max(
                actual,
                range.getBoundingClientRect().width / scale,
              );
            }
          }
          const limit =
            currentWidth -
            (Number.parseFloat(style.paddingLeft) || 0) -
            (Number.parseFloat(style.paddingRight) || 0);
          if (actual <= limit + 0.5) break;
          const next = fontSize * ((limit - 2) / actual);
          if (next < initial * 0.65) break;
          if (!heading.dataset.typoBase)
            heading.dataset.typoBase = String(fontSize);
          heading.style.fontSize = Math.floor(next * 10) / 10 + "px";
        }
      }
    }

    function apply(reset: boolean): void {
      if (reset) {
        document
          .querySelectorAll<HTMLElement>("[data-typo-base]")
          .forEach((heading) => {
            heading.style.removeProperty("font-size");
            delete heading.dataset.typoBase;
          });
      }

      const walker = document.createTreeWalker(
        document.body,
        NodeFilter.SHOW_TEXT,
      );
      const nodes: Text[] = [];
      let current: Node | null;
      while ((current = walker.nextNode())) {
        const parent = current.parentElement;
        if (
          parent &&
          !parent.closest(
            "script,style,noscript,textarea,input,select,option,code,pre,svg,[contenteditable=true],nextjs-portal",
          )
        ) {
          nodes.push(current as Text);
        }
      }

      for (const node of nodes) {
        const element = node.parentElement;
        if (!element) continue;
        const original = node.data;
        let text = original.replace(NUMERIC, "$1" + NB + "$2");
        if (element.closest("h1,h2,h3,h4")) {
          const parts = text.split(/([ \t\r\n]+)/);
          for (let i = parts.length - 3; i >= 0; i -= 2) {
            const word = parts[i] ?? "";
            const following = parts[i + 2] ?? "";
            const last = word.split(NB).at(-1) ?? "";
            if (
              SMALL.has(cleanWord(last)) &&
              /^[\p{L}\p{N}¿¡«(]/u.test(following)
            ) {
              parts[i] = word + NB + following;
              parts.splice(i + 1, 2);
            }
          }
          text = parts.join("");
        }
        if (text !== original) node.data = text;
      }

      for (let i = 0; i < nodes.length - 1; i++) {
        const a = nodes[i]!;
        const b = nodes[i + 1]!;
        const ap = a.parentElement;
        const bp = b.parentElement;
        if (!ap || !bp) continue;
        const x = a.data;
        const y = b.data;
        const tail = x.match(/[ \t\r\n]+$/)?.[0] ?? "";
        const head = y.match(/^[ \t\r\n]+/)?.[0] ?? "";
        if (!tail && !head) continue;

        const left = tail ? x.slice(0, -tail.length) : x;
        const right = head ? y.slice(head.length) : y;
        const numeric = /\d$/.test(left) && UNIT_START.test(right);
        const heading = ap.closest("h1,h2,h3,h4");
        const last = left.split(/[ \t\r\n\u00a0]+/).at(-1) ?? "";
        const title =
          !!heading &&
          heading === bp.closest("h1,h2,h3,h4") &&
          SMALL.has(cleanWord(last)) &&
          /^[\p{L}\p{N}]/u.test(right);
        if ((numeric || title) && blockOf(ap) === blockOf(bp)) {
          a.data = left + NB;
          b.data = right;
        }
      }

      document
        .querySelectorAll<HTMLElement>("[data-fit-line]")
        .forEach((element) => {
          const parent = element.parentElement;
          if (!parent) return;
          const available =
            Math.min(parent.clientWidth, document.documentElement.clientWidth) -
            4;
          if (available <= 0) return;
          for (let step = 0; step < 4; step++) {
            let widest = 0;
            const w = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
            let n: Node | null;
            while ((n = w.nextNode())) {
              const text = n as Text;
              const re = /[^ \t\r\n]+/gu;
              let match: RegExpExecArray | null;
              while ((match = re.exec(text.data))) {
                const range = document.createRange();
                range.setStart(text, match.index);
                range.setEnd(text, match.index + match[0].length);
                widest = Math.max(widest, range.getBoundingClientRect().width);
              }
            }
            const rect = parent.getBoundingClientRect();
            const scale = parent.offsetWidth
              ? rect.width / parent.offsetWidth || 1
              : 1;
            widest /= scale;
            if (widest <= available + 0.5) break;
            const fontSize = Number.parseFloat(
              getComputedStyle(element).fontSize,
            );
            if (!element.dataset.typoBase)
              element.dataset.typoBase = String(fontSize);
            element.style.fontSize =
              Math.floor(fontSize * ((available - 2) / widest) * 10) / 10 +
              "px";
          }
        });

      document
        .querySelectorAll<HTMLElement>("h1,h2,h3,h4")
        .forEach((heading) => {
          if (heading.textContent?.includes(NB)) fitHeading(heading);
        });
    }

    let resetPending = false;
    function schedule(reset = false): void {
      if (reset) resetPending = true;
      if (!timer)
        timer = window.setTimeout(() => {
          timer = 0;
          const shouldReset = resetPending;
          resetPending = false;
          observer.disconnect();
          try {
            apply(shouldReset);
          } finally {
            observe();
          }
        }, 60);
    }

    const observer = new MutationObserver(() => schedule());
    function observe(): void {
      observer.observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true,
      });
    }

    const onResize = () => schedule(true);
    const onFonts = () => schedule(true);
    schedule();
    window.addEventListener("resize", onResize);
    void document.fonts.ready.then(onFonts);
    document.fonts.addEventListener("loadingdone", onFonts);
    return () => {
      observer.disconnect();
      if (timer) window.clearTimeout(timer);
      window.removeEventListener("resize", onResize);
      document.fonts.removeEventListener("loadingdone", onFonts);
    };
  }, []);

  return null;
}
