/**
 * @fileoverview Stable hashing helpers for staged portfolio import rows.
 */

import { createHash } from 'node:crypto';

/**
 * Hashes normalized import data in a deterministic field order.
 *
 * @param value Normalized import payload.
 * @returns SHA-256 hex digest used for future duplicate detection.
 */
export function hashPortfolioImportRow(value: Record<string, unknown>) {
  return createHash('sha256')
    .update(JSON.stringify(sortRecordKeys(value)))
    .digest('hex');
}

function sortRecordKeys(value: unknown): unknown {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return value;
  }

  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, childValue]) => [key, sortRecordKeys(childValue)]),
  );
}
