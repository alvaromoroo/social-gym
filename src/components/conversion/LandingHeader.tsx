import type { ReactElement } from "react";

import { BrandLogo } from "@/components/brand/BrandLogo";
import { site } from "@/content/site";
import { Link } from "@/i18n/navigation";

import styles from "./Conversion.module.css";

export function LandingHeader({
  hyrox = false,
}: {
  hyrox?: boolean;
}): ReactElement {
  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <Link className={styles.brand} href="/">
          <BrandLogo
            tone={hyrox ? "on-dark" : "on-light"}
            size={40}
            priority
            className={styles.brandLogo}
          />
          <span className={styles.brandName}>{site.name}</span>
        </Link>
        <span className={styles.kicker}>
          {hyrox ? "Official HYROX Training Club" : "Calahorra · La Rioja"}
        </span>
      </header>
    </div>
  );
}
