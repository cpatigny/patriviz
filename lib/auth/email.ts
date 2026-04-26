/**
 * @fileoverview Shared email normalization helpers for auth and allowlist
 * flows.
 */

/**
 * Normalizes an email for case-insensitive comparisons and persistence.
 */
export function normalizeEmail(email?: string | null) {
  return email?.trim().toLowerCase() ?? null;
}
