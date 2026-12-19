import Image from "next/image";
import type { ReactElement } from "react";

export interface BrandLogoProps {
  /** `on-light` is the black mark; `on-dark` is the white mark. Both are transparent. */
  tone: "on-light" | "on-dark";
  size?: number;
  className?: string;
  priority?: boolean;
}

export function BrandLogo({
  tone,
  size = 40,
  className,
  priority = false,
}: BrandLogoProps): ReactElement {
  return (
    <Image
      src={tone === "on-light" ? "/logo.png" : "/white-logo.png"}
      alt=""
      aria-hidden
      width={size}
      height={size}
      sizes={`${String(size)}px`}
      loading={priority ? "eager" : undefined}
      className={className}
      style={{ background: "transparent" }}
    />
  );
}
