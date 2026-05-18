/**
 * @fileoverview Shared account deletion policy constants and pure checks.
 */

export const ACCOUNT_DELETION_CONFIRMATION_TEXT = 'SUPPRIMER';
export const ACCOUNT_DELETION_REAUTH_CHALLENGE_COOKIE =
  'patriviz.account-deletion-reauth';
export const ACCOUNT_DELETION_REAUTH_WINDOW_MS = 5 * 60 * 1000;

/**
 * Returns whether a sensitive action was recently verified by the user.
 *
 * @param verifiedAt Last persisted sensitive-authentication timestamp.
 * @param now Current time used for deterministic tests and rendering.
 * @returns True when the timestamp is inside the accepted verification window.
 */
export function isSensitiveAuthRecent(
  verifiedAt: Date | null | undefined,
  now = new Date(),
) {
  if (!verifiedAt) {
    return false;
  }

  const ageMs = now.getTime() - verifiedAt.getTime();

  return ageMs >= 0 && ageMs <= ACCOUNT_DELETION_REAUTH_WINDOW_MS;
}

/**
 * Returns the expiration date of a sensitive-authentication timestamp.
 *
 * @param verifiedAt Last persisted sensitive-authentication timestamp.
 * @returns Expiration date, or null when no timestamp exists.
 */
export function getSensitiveAuthExpiresAt(verifiedAt: Date | null | undefined) {
  if (!verifiedAt) {
    return null;
  }

  return new Date(verifiedAt.getTime() + ACCOUNT_DELETION_REAUTH_WINDOW_MS);
}

/**
 * Validates the typed confirmation used before account deletion.
 *
 * @param confirmation Candidate confirmation value entered by the user.
 * @returns True only for the exact destructive confirmation text.
 */
export function isAccountDeletionConfirmationValid(confirmation: string) {
  return confirmation.trim() === ACCOUNT_DELETION_CONFIRMATION_TEXT;
}
