import Image from "next/image";
import type { ReactElement } from "react";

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
          <Image
            src={hyrox ? "/white-logo.png" : "/logo.png"}
            alt=""
            width={40}
            height={40}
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
