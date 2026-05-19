import { ACCESS_DENIED_REDIRECT } from '@/lib/constants/routes';
import { normalizeEmail } from '@/lib/auth/email';
import { USER_ROLES } from '@/lib/constants/auth';
import type { UserRole } from '@/lib/types/auth';

const DEFAULT_ADMIN_ROLE = USER_ROLES.admin;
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
 * Promotes the persisted User row to ADMIN after the bootstrap admin has
 * successfully signed in. This runs after Auth.js has created the user, so it
 * only updates existing records and does not participate in access checks.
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
) {
  const normalizedEmail = normalizeEmail(email);

  if (!normalizedEmail || !updateUserRoleByEmail) {
    return false;
  }

  if (!isBootstrapAdminEmail(normalizedEmail, adminEmail)) {
    return false;
  }

  await updateUserRoleByEmail(normalizedEmail, DEFAULT_ADMIN_ROLE);

  return true;
}

export { ACCESS_DENIED_REDIRECT, DEFAULT_ADMIN_ROLE, DEFAULT_USER_ROLE };
export { normalizeEmail };
