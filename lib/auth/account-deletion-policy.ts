/**
 * @fileoverview Shared account deletion policy constants and pure checks.
 */

export const ACCOUNT_DELETION_CONFIRMATION_TEXT = 'SUPPRIMER';
export const ACCOUNT_DELETION_REAUTH_CHALLENGE_COOKIE =
  'patriviz.account-deletion-reauth';
export const ACCOUNT_DELETION_REAUTH_WINDOW_MS = 5 * 60 * 1000;

/**
 * Validates the typed confirmation used before account deletion.
 *
 * @param confirmation Candidate confirmation value entered by the user.
 * @returns True only for the exact destructive confirmation text.
 */
export function isAccountDeletionConfirmationValid(confirmation: string) {
  return confirmation.trim() === ACCOUNT_DELETION_CONFIRMATION_TEXT;
}
