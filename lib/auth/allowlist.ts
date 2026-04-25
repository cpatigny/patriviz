import { USER_ROLES } from '@/lib/constants/auth';
import { ACCESS_DENIED_REDIRECT } from '@/lib/constants/routes';

const DEFAULT_USER_ROLE = USER_ROLES.user;
const DEFAULT_ADMIN_ROLE = USER_ROLES.admin;

/**
 * Minimal read contract needed to decide whether an email may continue the
 * sign-in flow.
 */
type AllowlistReader = {
  allowedUser: {
    findUnique(args: {
      where: { email: string };
      select: { id: true };
    }): Promise<{ id: string } | null>;
  };
};

/**
 * Additional write contract used only after persistence, when the bootstrap
 * admin needs to be promoted from USER to ADMIN.
 */
type BootstrapAdminWriter = {
  user?: {
    updateMany(args: unknown): Promise<{ count: number }>;
  };
};

/**
 * Normalizes user emails so allowlist checks and bootstrap-admin comparisons
 * stay case-insensitive and ignore accidental surrounding whitespace.
 */
export function normalizeEmail(email?: string | null) {
  return email?.trim().toLowerCase() ?? null;
}

/**
 * Returns true when the incoming email matches the bootstrap admin address from
 * configuration. This path exists only to let the first owner into a locked
 * down app without a manual database edit.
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
 * The bootstrap admin email bypasses the allowlist once; every other account
 * must already exist in AllowedUser.
 */
export async function getAllowlistedSignInResult(
  db: AllowlistReader,
  email?: string | null,
  adminEmail = process.env.ADMIN_EMAIL,
) {
  const normalizedEmail = normalizeEmail(email);

  if (!normalizedEmail) {
    return ACCESS_DENIED_REDIRECT;
  }

  if (isBootstrapAdminEmail(normalizedEmail, adminEmail)) {
    return true;
  }

  const allowedUser = await db.allowedUser.findUnique({
    where: { email: normalizedEmail },
    select: { id: true },
  });

  return allowedUser ? true : ACCESS_DENIED_REDIRECT;
}

/**
 * Promotes the persisted User row to ADMIN after the bootstrap admin has
 * successfully signed in. This runs after Auth.js has created the user, so it
 * only updates existing records and does not participate in access checks.
 */
export async function syncBootstrapAdminRole(
  db: AllowlistReader & BootstrapAdminWriter,
  email?: string | null,
  adminEmail = process.env.ADMIN_EMAIL,
) {
  const normalizedEmail = normalizeEmail(email);

  if (
    !normalizedEmail ||
    !db.user ||
    !isBootstrapAdminEmail(normalizedEmail, adminEmail)
  ) {
    return false;
  }

  await db.user.updateMany({
    where: { email: normalizedEmail },
    data: { role: DEFAULT_ADMIN_ROLE },
  });

  return true;
}

export { ACCESS_DENIED_REDIRECT, DEFAULT_ADMIN_ROLE, DEFAULT_USER_ROLE };
