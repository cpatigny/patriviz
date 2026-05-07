import { USER_ROLES } from '@/lib/constants/auth';
import { ACCESS_DENIED_REDIRECT } from '@/lib/constants/routes';
import { normalizeEmail } from '@/lib/auth/email';
import type { UserRole } from '@/lib/types/auth';

const DEFAULT_USER_ROLE = USER_ROLES.user;
const DEFAULT_ADMIN_ROLE = USER_ROLES.admin;

/**
 * Minimal read contract needed to decide whether an email may continue the
 * sign-in flow.
 */
export type FindAllowedUserByEmail = (
  email: string,
) => Promise<{ id: string } | null>;

/**
 * Minimal read contract used to keep the bootstrap-admin bypass one-time.
 */
export type FindAuthUserByEmail = (
  email: string,
) => Promise<{ id: string } | null>;

/**
 * Additional write contract used only after persistence, when the bootstrap
 * admin needs to be promoted from USER to ADMIN.
 */
export type UpdateUserRoleByEmail = (
  email: string,
  role: UserRole,
) => Promise<number | void>;

/**
 * Additional write contract used to seed the bootstrap admin into the
 * allowlist after its first successful sign-in.
 */
export type UpsertAllowedUserByEmail = (
  email: string,
  note: string,
) => Promise<void>;

const BOOTSTRAP_ADMIN_ALLOWLIST_NOTE = 'Administrateur initial';

/**
 * Returns true when the incoming email matches the bootstrap admin address from
 * configuration. This path exists only to let the first owner into a locked
 * down app without a manual database edit.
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
 * The bootstrap admin email bypasses the allowlist only before its first User
 * row exists; every other account must already exist in AllowedUser.
 *
 * @param findAllowedUserByEmail Read contract used to check allowlist
 * persistence.
 * @param email Candidate sign-in email.
 * @param adminEmail Bootstrap admin email configured for the app.
 * @returns `true` when access is allowed, otherwise the shared access-denied
 * redirect target.
 */
export async function getAllowlistedSignInResult(
  findAllowedUserByEmail: FindAllowedUserByEmail,
  findAuthUserByEmail: FindAuthUserByEmail,
  email?: string | null,
  adminEmail = process.env.ADMIN_EMAIL,
) {
  const normalizedEmail = normalizeEmail(email);

  if (!normalizedEmail) {
    return ACCESS_DENIED_REDIRECT;
  }

  if (
    isBootstrapAdminEmail(normalizedEmail, adminEmail) &&
    !(await findAuthUserByEmail(normalizedEmail))
  ) {
    return true;
  }

  const allowedUser = await findAllowedUserByEmail(normalizedEmail);

  return allowedUser ? true : ACCESS_DENIED_REDIRECT;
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
  upsertAllowedUserByEmail: UpsertAllowedUserByEmail | undefined,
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
  await upsertAllowedUserByEmail?.(
    normalizedEmail,
    BOOTSTRAP_ADMIN_ALLOWLIST_NOTE,
  );

  return true;
}

export { ACCESS_DENIED_REDIRECT, DEFAULT_ADMIN_ROLE, DEFAULT_USER_ROLE };
export { normalizeEmail };
