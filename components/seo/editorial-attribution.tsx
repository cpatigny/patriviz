/**
 * @fileoverview Visible editorial authorship and review information for SEO pages.
 */

import { parseEditorialReviewDate } from '@/lib/seo/editorial-content';

export type EditorialAttributionProps = {
  lastReviewed: string;
};

const FRENCH_REVIEW_DATE_FORMATTER = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

/**
 * Renders human-readable authorship, review, and optional review information.
 *
 * @param props Editorial information verified for a page.
 * @returns An editorial attribution landmark.
 */
export function EditorialAttribution({
  lastReviewed,
}: EditorialAttributionProps) {
  const validatedDate = parseEditorialReviewDate(lastReviewed);
  const formattedReviewDate = FRENCH_REVIEW_DATE_FORMATTER.format(
    new Date(`${validatedDate}T00:00:00.000Z`),
  );

  return (
    <div
      role="complementary"
      aria-label="Informations éditoriales"
      className="mt-5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm leading-6 text-muted-foreground"
    >
      <span>Publié et maintenu par Patriviz</span>
      <span aria-hidden="true" className="text-border">
        ·
      </span>
      <span>
        Vérifié le <time dateTime={validatedDate}>{formattedReviewDate}</time>
      </span>
    </div>
  );
}
