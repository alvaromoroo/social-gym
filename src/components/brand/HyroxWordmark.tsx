import type { ReactElement } from "react";

/**
 * HYROX wordmark drawn as monolinear capitals: wide tracking, squared H/Y/R/X
 * and a rounded-rectangle O. Used when the repo has no official logo file.
 */
export function HyroxWordmark({
  className,
}: {
  className?: string;
}): ReactElement {
  return (
    <svg
      className={className}
      viewBox="0 0 520 72"
      role="img"
      aria-label="HYROX"
      fill="none"
    >
      <g
        stroke="#FFED00"
        strokeWidth="10"
        strokeLinecap="square"
        strokeLinejoin="miter"
      >
        <path d="M12 8v56M52 8v56M12 36h40" />
        <path d="M96 8l28 28 28-28M124 36v28" />
        <path d="M180 64V8h26c12 0 20 7 20 16s-8 16-20 16h-26M206 40l26 24" />
        <rect x="268" y="8" width="48" height="56" rx="16" />
        <path d="M360 8l48 56M408 8L360 64" />
      </g>
    </svg>
  );
}
