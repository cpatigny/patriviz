/**
 * @fileoverview Visible editorial authorship and review information for SEO pages.
 */

import Link from 'next/link';

import { parseEditorialReviewDate } from '@/lib/seo/editorial-content';

export type EditorialAttributionProps = {
  author: {
    name: string;
    href: string;
    role: string;
  };
  lastReviewed: string;
  reviewer?: {
    name: string;
    role: string;
  };
  disclaimer?: string;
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
  author,
  lastReviewed,
  reviewer,
  disclaimer,
}: EditorialAttributionProps) {
  const validatedDate = parseEditorialReviewDate(lastReviewed);
  const formattedReviewDate = FRENCH_REVIEW_DATE_FORMATTER.format(
    new Date(`${validatedDate}T00:00:00.000Z`),
  );

  return (
    <aside aria-label="Informations éditoriales">
      <p>
        Créé par{' '}
        <Link
          className="font-medium text-foreground underline underline-offset-4 transition-colors hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
          href={author.href}
        >
          {author.name}
        </Link>
        , {author.role}.
      </p>
      <p>
        Dernière révision :{' '}
        <time dateTime={validatedDate}>{formattedReviewDate}</time>.
      </p>
      {reviewer ? (
        <p>
          Relu par {reviewer.name}, {reviewer.role}.
        </p>
      ) : null}
      {disclaimer ? <p>{disclaimer}</p> : null}
    </aside>
  );
}
