import type { ReactElement } from "react";

import { legalNav } from "@/content/nav";
import { Link } from "@/i18n/navigation";

import styles from "./Conversion.module.css";

export function LandingFooter(): ReactElement {
  return (
    <div className={styles.shell}>
      <nav className={styles.legal} aria-label="Legal">
        {legalNav.map((item) => (
          <Link key={item.href} href={item.href}>
            {item.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
