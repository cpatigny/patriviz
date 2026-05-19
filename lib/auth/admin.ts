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
 *
 * @param role Persisted user role read from storage.
 * @returns `true` when the role should be treated as administrative.
 */
export function isAdminRole(role: string) {
  return role === USER_ROLES.admin || role === USER_ROLES.owner;
}

/**
 * Resolves the persisted role for an email and returns whether that role should
 * be treated as administrative.
 *
 * @param getRole Minimal role-reader contract used to decouple policy from
 * persistence.
 * @param email Optional email extracted from the current authenticated session.
 * @returns The persisted role plus the derived admin-access flag.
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
