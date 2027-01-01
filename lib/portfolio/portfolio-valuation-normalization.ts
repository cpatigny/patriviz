/**
 * @fileoverview User-input normalization helpers for portfolio valuations.
 */

import { fitsPortfolioDecimal } from './money';
import {
  isDateOnlyOnOrBeforeToday,
  parseDateOnlyToUtcDate,
} from '@/lib/validation/date-only';

/**
 * Parses a form date into the UTC day used by valuation snapshots.
 *
 * @param value User-entered date-only string.
 * @returns UTC date at midnight, or null when invalid.
 */
export function normalizeValuationDate(value?: string | null) {
  const normalizedValue = value?.trim() ?? '';

  if (!isDateOnlyOnOrBeforeToday(normalizedValue)) {
    return null;
  }

  return parseDateOnlyToUtcDate(normalizedValue);
}

/**
 * Normalizes a positive user-entered money value to the database decimal
 * string format accepted by portfolio valuation persistence.
 *
 * @param value User-entered money value using comma or dot decimal separator.
 * @returns Normalized decimal string, or null when invalid or non-positive.
 */
export function normalizeValuationValue(value?: string | null) {
  const normalizedValue = value?.trim().replace(',', '.') ?? '';

  if (!fitsPortfolioDecimal(normalizedValue)) {
    return null;
  }

  return Number(normalizedValue) > 0 ? normalizedValue : null;
}
