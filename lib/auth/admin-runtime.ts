/**
 * @fileoverview Runtime admin-access helpers that bind the pure admin policy to
 * persisted roles and Next.js redirects.
 */

import { redirect } from 'next/navigation';

import { APP_ROUTES } from '@/lib/constants/routes';

import { resolveAdminAccess } from './admin';
import { getPersistedUserRole } from './user-role';

/**
 * Redirects non-admin users away from admin-only surfaces and returns the
 * resolved admin role for callers that need it.
 *
 * @param userId Persisted user id resolved by the caller from Auth.js runtime
 * data.
 * @returns The persisted admin role when access is granted.
 */
export async function requireAdminAccess(userId?: string | null) {
  const access = await resolveAdminAccess(getPersistedUserRole, userId);

  if (!access.isAdmin) {
    redirect(APP_ROUTES.dashboard);
  }

  return access.role;
}
