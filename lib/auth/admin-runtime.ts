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
 */
export async function requireAdminAccess(email?: string | null) {
  const access = await resolveAdminAccess(getPersistedUserRole, email);

  if (!access.isAdmin) {
    redirect(APP_ROUTES.dashboard);
  }

  return access.role;
}
