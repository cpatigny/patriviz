/**
 * @fileoverview Shared email normalization helpers for auth and allowlist
 * flows.
 */

/**
 * Normalizes an email for case-insensitive comparisons and persistence.
 *
 * @param email Candidate email value from runtime or form input.
 * @returns A trimmed lowercased email, or `null` when the input is empty.
 */
export function normalizeEmail(email?: string | null) {
  return email?.trim().toLowerCase() ?? null;
}
