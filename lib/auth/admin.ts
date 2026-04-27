/**
 * @fileoverview Pure admin-access helpers shared by runtime code and tests.
 */

import { USER_ROLES } from '@/lib/constants/auth';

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
