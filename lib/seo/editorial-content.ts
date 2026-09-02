/**
 * @fileoverview Shared editorial author and review-date metadata for SEO content.
 */

import { APP_ROUTES } from '@/lib/constants/routes';
import { isValidDateOnlyString } from '@/lib/validation/date-only';

export const EDITORIAL_AUTHOR = {
  name: 'Clément Patigny',
  href: APP_ROUTES.about,
  role: 'créateur de Patriviz',
} as const;

/**
 * Validates and returns an editorial review date without substituting a clock date.
 *
 * @param value Candidate `YYYY-MM-DD` review date.
 * @returns The unchanged valid review date.
 * @throws {Error} When the value is malformed or not a real calendar date.
 */
export function parseEditorialReviewDate(value: string): string {
  if (!isValidDateOnlyString(value)) {
    throw new Error(`Invalid editorial review date: ${value}`);
  }

  return value;
}
