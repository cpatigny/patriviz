/**
 * @fileoverview Shared admin-access helpers for server-rendered admin routes
 * and their tests.
 */

import { redirect } from 'next/navigation';

import { USER_ROLES } from '@/lib/constants/auth';
import { APP_ROUTES } from '@/lib/constants/routes';

/**
 * Minimal role lookup contract used by the admin access helpers.
 */
export type AdminRoleReader = (email?: string | null) => Promise<string>;

/**
 * Returns whether a resolved role grants access to admin-only surfaces.
 */
export function isAdminRole(role: string) {
  return role === USER_ROLES.admin;
}

/**
 * Resolves the persisted role for an email and returns whether that role should
 * be treated as administrative.
 */
export async function resolveAdminAccess(
  getRole: AdminRoleReader,
  email?: string | null,
) {
  const role = await getRole(email);

  return {
    role,
    isAdmin: isAdminRole(role),
  };
}

/**
 * Redirects non-admin users away from admin-only surfaces and returns the
 * resolved admin role for callers that need it.
 */
export async function requireAdminAccess(email?: string | null) {
  const { getPersistedUserRole } = await import('./user-role');
  const access = await resolveAdminAccess(getPersistedUserRole, email);

  if (!access.isAdmin) {
    redirect(APP_ROUTES.dashboard);
  }

  return access.role;
}
