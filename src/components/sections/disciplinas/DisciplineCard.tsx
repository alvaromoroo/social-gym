import Image from "next/image";
import type { ReactElement } from "react";

import { disciplinas } from "@/content/disciplinas";
import { Link } from "@/i18n/navigation";
import { existingImage } from "@/lib/media/public-file";
import { disciplinePathname } from "@/lib/seo/routes";
import type { Discipline } from "@/types/content";

import styles from "./DisciplinesCarousel.module.css";
import { MetricRing } from "./MetricRing";

export interface DisciplineCardProps {
  discipline: Discipline;
  index: number;
  total: number;
  metricsLabel: string;
}

export function DisciplineCard({
  discipline,
  index,
  total,
  metricsLabel,
}: DisciplineCardProps): ReactElement {
  const { image, video } = discipline;
  const hasVideo = video !== undefined && video.length > 0;
  const photo = existingImage(image.src);
  const hasImage = photo !== "";

  return (
    <article className={styles.card} data-card>
      <div className={styles.cardMedia} data-card-media aria-hidden>
        {hasImage ? (
          <Image
            className={styles.cardImage}
            src={photo}
            alt=""
            data-cover-focus={discipline.slug === "social-hybrid" ? "top" : undefined}
            fill
            sizes="(min-width: 48rem) 68vw, 100vw"
          />
        ) : (
          // Placeholder until photography lands
          <div className={styles.cardPlaceholder}>
            <span className={styles.cardPlaceholderCode}>
              {discipline.code}
            </span>
            <span className={styles.cardPlaceholderHint}>
              {discipline.name}
            </span>
          </div>
        )}
        {hasVideo ? (
          <video
            className={styles.cardVideo}
            muted
            loop
            playsInline
            preload="none"
            tabIndex={-1}
            data-card-video
          >
            {video.map((source) => (
              <source key={source.src} src={source.src} type={source.type} />
            ))}
          </video>
        ) : null}
      </div>

      <div className={styles.cardScrim} aria-hidden />
      <div className={styles.cardRing} data-card-ring aria-hidden />

      <div className={styles.cardInner}>
        <div className={styles.cardTop}>
          <span className={styles.cardIndex}>
            {String(index + 1).padStart(2, "0")}
            <span className={styles.cardIndexTotal}>
              {` / ${String(total).padStart(2, "0")}`}
            </span>
          </span>
          <span className={styles.cardBadge}>{discipline.badge}</span>
        </div>

        <div className={styles.cardCopy} data-card-copy>
          <h2 className={styles.cardTitle}>
            <Link
              className={styles.cardLink}
              href={disciplinePathname(discipline.slug)}
            >
              {discipline.name}
            </Link>
          </h2>
          <p className={styles.cardText}>{discipline.shortDescription}</p>

          <p className={styles.cardHint} aria-hidden>
            <span className={styles.cardHintTouch}>
              {disciplinas.cardHintTouch}
            </span>
            <span className={styles.cardHintPointer}>
              {disciplinas.cardHintPointer}
            </span>
            <span className={styles.cardHintArrow}>→</span>
          </p>

          <div
            className={styles.metrics}
            role="group"
            aria-label={`${metricsLabel} — ${discipline.name}`}
          >
            {discipline.metrics.map((metric) => (
              <MetricRing
                key={metric.label}
                metric={metric}
                gradientId={`ring-${discipline.slug}-${metric.label.toLowerCase()}`}
              />
            ))}
          </div>
        </div>
      </div>
    </article>
  );
}
