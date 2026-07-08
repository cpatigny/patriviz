/**
 * @fileoverview Shared identifiers for UI-only sensitive-action return state.
 */

export const SENSITIVE_ACTION_QUERY_PARAM = 'sensitiveAction';
export const SENSITIVE_ACTION_RETURN_TO_PARAM = 'returnTo';

export const SETTINGS_ACCOUNT_DELETION_SENSITIVE_ACTION =
  'settings:delete-account';
export const SETTINGS_DATA_EXPORT_SENSITIVE_ACTION = 'settings:data-export';

const SENSITIVE_ACTION_RETURN_MAX_LENGTH = 160;
const SENSITIVE_ACTION_RETURN_PATTERN = /^[A-Za-z0-9:_-]+$/;

/**
 * Builds the UI return marker for one admin role-management dialog.
 *
 * @param userId Persisted user id targeted by the role action.
 * @returns Stable query value used only to reopen the matching dialog.
 */
export function getAdminUserRoleSensitiveAction(userId: string) {
  return `admin-user-role:${userId}`;
}

/**
 * Builds the UI return marker for one admin status-management dialog.
 *
 * @param userId Persisted user id targeted by the status action.
 * @returns Stable query value used only to reopen the matching dialog.
 */
export function getAdminUserStatusSensitiveAction(userId: string) {
  return `admin-user-status:${userId}`;
}

/**
 * Builds the UI return marker for one admin force-sign-out dialog.
 *
 * @param userId Persisted user id targeted by the session action.
 * @returns Stable query value used only to reopen the matching dialog.
 */
export function getAdminUserForceSignOutSensitiveAction(userId: string) {
  return `admin-user-sign-out:${userId}`;
}

/**
 * Builds the UI return marker for one admin account-deletion dialog.
 *
 * @param userId Persisted user id targeted by the deletion action.
 * @returns Stable query value used only to reopen the matching dialog.
 */
export function getAdminUserDeletionSensitiveAction(userId: string) {
  return `admin-user-delete:${userId}`;
}

/**
 * Builds the UI return marker for one admin account-export download.
 *
 * @param userId Persisted user id targeted by the export action.
 * @returns Stable query value used only to start the matching download.
 */
export function getAdminUserExportSensitiveAction(userId: string) {
  return `admin-user-export:${userId}`;
}

/**
 * Builds the UI return marker for one admin legal acceptance proof download.
 *
 * @param userId Persisted user id targeted by the export action.
 * @param acceptanceId Persisted legal acceptance id targeted by the export.
 * @returns Stable query value used only to start the matching download.
 */
export function getAdminUserLegalAcceptanceProofSensitiveAction(
  userId: string,
  acceptanceId: string,
) {
  return `admin-user-legal-proof:${userId}:${acceptanceId}`;
}

/**
 * Builds the UI return marker for granting a permanent free subscription.
 *
 * @param userId Persisted user id targeted by the billing action.
 * @returns Stable query value used only to reopen the matching dialog.
 */
export function getAdminUserFreeSubscriptionSensitiveAction(userId: string) {
  return `admin-user-free-subscription:${userId}`;
}

/**
 * Builds the UI return marker for granting a temporary trial subscription.
 *
 * @param userId Persisted user id targeted by the billing action.
 * @returns Stable query value used only to reopen the matching dialog.
 */
export function getAdminUserTemporaryTrialSensitiveAction(userId: string) {
  return `admin-user-temporary-trial:${userId}`;
}

/**
 * Builds the UI return marker for transferring account access after recovery.
 *
 * @param userId Persisted source user id whose access is being recovered.
 * @returns Stable query value used only to reopen the matching dialog.
 */
export function getAdminUserAccountRecoverySensitiveAction(userId: string) {
  return `admin-user-account-recovery:${userId}`;
}

/**
 * Accepts only short, local sensitive-action markers before reflecting them in
 * same-origin callback redirects.
 *
 * @param value Raw form value submitted before the OAuth redirect.
 * @returns Normalized marker, or null when the value is not safe to reflect.
 */
export function normalizeSensitiveActionReturnValue(
  value: FormDataEntryValue | null,
) {
  if (typeof value !== 'string') {
    return null;
  }

  const trimmedValue = value.trim();

  if (
    !trimmedValue ||
    trimmedValue.length > SENSITIVE_ACTION_RETURN_MAX_LENGTH ||
    !SENSITIVE_ACTION_RETURN_PATTERN.test(trimmedValue)
  ) {
    return null;
  }

  return trimmedValue;
}
