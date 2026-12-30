import type { ReactElement } from "react";

import { GoogleRatingBadge } from "@/components/ui/GoogleRatingBadge";
import { site } from "@/content/site";

import styles from "./Home.module.css";
import { revealDelay } from "./reveal";

export const MAPS_URL = `https://www.google.com/maps/place/?q=place_id:${site.googlePlaceId}`;

/**
 * Badge de Google: solo la pastilla blanca con la G, 5 estrellas doradas y
 * «4,9/5» (regla de Álvaro, 22/12/2026). Sigue enlazando a las reseñas.
 */
export function VisitReviews(): ReactElement {
  return (
    <a
      className={styles.reviews}
      href={MAPS_URL}
      target="_blank"
      rel="noopener"
      data-rv
      style={revealDelay(220)}
    >
      <GoogleRatingBadge />
    </a>
  );
}
