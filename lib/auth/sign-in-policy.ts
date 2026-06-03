import { AUTH_ERROR_CODES } from '@/lib/constants/auth-errors';
import { ACCESS_DENIED_REDIRECT, APP_ROUTES } from '@/lib/constants/routes';
import { normalizeEmail } from '@/lib/auth/email';
import { USER_ROLES } from '@/lib/constants/auth';
import type { AdminBillingOperationReason } from '@/lib/constants/admin-billing';
import type { UserRole } from '@/lib/types/auth';

const DEFAULT_ADMIN_ROLE = USER_ROLES.admin;
const DEFAULT_OWNER_ROLE = USER_ROLES.owner;
const DEFAULT_USER_ROLE = USER_ROLES.user;

/**
 * Additional write contract used only after persistence, when the bootstrap
 * admin needs to be promoted from USER to ADMIN.
 */
export type UpdateUserRoleByEmail = (
  email: string,
  role: UserRole,
) => Promise<number | void>;

/**
 * Read contract used by the bootstrap flow to avoid creating multiple owners
 * when ADMIN_EMAIL changes after the first production owner exists.
 */
export type HasActiveOwner = (excludingEmail: string) => Promise<boolean>;

/**
 * Read contract used before persistence to reject accounts blocked by an
 * administrator.
 */
export type UserBanLookupResult =
  | boolean
  | {
      banned: boolean;
      reason?: AdminBillingOperationReason | null;
    };

export type IsUserBannedByEmail = (
  email: string,
) => Promise<UserBanLookupResult>;

/**
 * Returns true when the incoming email matches the bootstrap admin address from
 * configuration.
 *
 * @param email Candidate sign-in email.
 * @param adminEmail Bootstrap admin email configured for the app.
 * @returns `true` when the candidate is the configured bootstrap admin.
 */
export function isBootstrapAdminEmail(
  email?: string | null,
  adminEmail = process.env.ADMIN_EMAIL,
) {
  const normalizedEmail = normalizeEmail(email);
  const normalizedAdminEmail = normalizeEmail(adminEmail);

  return Boolean(
    normalizedEmail &&
    normalizedAdminEmail &&
    normalizedEmail === normalizedAdminEmail,
  );
}

/**
 * Decides whether a Google account is allowed to continue the sign-in flow.
 * Patriviz is public, so any OAuth account with a normalized email can sign in.
 *
 * @param email Candidate sign-in email.
 * @returns `true` when the provider returned an email, otherwise the shared
 * access-denied redirect target.
 */
export function getPublicSignInResult(email?: string | null) {
  const normalizedEmail = normalizeEmail(email);

  if (!normalizedEmail) {
    return ACCESS_DENIED_REDIRECT;
  }

  return true;
}

/**
 * Decides whether a public Google account can sign in, including the persisted
 * ban policy when the user already exists.
 *
 * @param isUserBannedByEmail Optional persistence callback for ban lookups.
 * @param email Candidate sign-in email.
 * @returns `true` when the sign-in may continue, otherwise a redirect target.
 */
export async function resolvePublicSignInResult(
  isUserBannedByEmail: IsUserBannedByEmail | undefined,
  email?: string | null,
) {
  const publicResult = getPublicSignInResult(email);

  if (publicResult !== true) {
    return publicResult;
  }

  const normalizedEmail = normalizeEmail(email);

  if (!normalizedEmail || !isUserBannedByEmail) {
    return true;
  }

  const banResult = await isUserBannedByEmail(normalizedEmail);

  if (isBanResultBanned(banResult)) {
    const params = new URLSearchParams({
      error: AUTH_ERROR_CODES.accountBanned,
    });
    const reason = getBanResultReason(banResult);

    if (reason) {
      params.set('reason', reason);
    }

    return `${APP_ROUTES.authError}?${params.toString()}`;
  }

  return true;
}

function isBanResultBanned(result: UserBanLookupResult) {
  return typeof result === 'boolean' ? result : result.banned;
}

function getBanResultReason(result: UserBanLookupResult) {
  return typeof result === 'boolean' ? null : (result.reason ?? null);
}

/**
 * Promotes the persisted User row after the bootstrap admin has successfully
 * signed in. This runs after Auth.js has created the user, so it only updates
 * existing records and does not participate in access checks.
 *
 * @param updateUserRoleByEmail Optional persistence callback able to promote a
 * stored user role.
 * @param email Candidate authenticated email.
 * @param adminEmail Bootstrap admin email configured for the app.
 * @returns `true` when a bootstrap-admin promotion was attempted.
 */
export async function syncBootstrapAdminRole(
  updateUserRoleByEmail: UpdateUserRoleByEmail | undefined,
  email?: string | null,
  adminEmail = process.env.ADMIN_EMAIL,
  hasActiveOwner?: HasActiveOwner,
) {
  const normalizedEmail = normalizeEmail(email);

  if (!normalizedEmail || !updateUserRoleByEmail) {
    return false;
  }

  if (!isBootstrapAdminEmail(normalizedEmail, adminEmail)) {
    return false;
  }

  const ownerExists = hasActiveOwner
    ? await hasActiveOwner(normalizedEmail)
    : false;

  await updateUserRoleByEmail(
    normalizedEmail,
    ownerExists ? DEFAULT_ADMIN_ROLE : DEFAULT_OWNER_ROLE,
  );

  return true;
}

export {
  ACCESS_DENIED_REDIRECT,
  DEFAULT_ADMIN_ROLE,
  DEFAULT_OWNER_ROLE,
  DEFAULT_USER_ROLE,
};
export { normalizeEmail };
