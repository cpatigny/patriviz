/**
 * @fileoverview Cached runtime helpers that resolve the authenticated app user
 * for the shared protected navigation shell.
 */

import { cache } from 'react';
import { redirect } from 'next/navigation';

import { auth } from '@/auth';
import { APP_ROUTES } from '@/lib/constants/routes';
import type { UserRole } from '@/lib/types/auth';

import { isAdminRole } from './admin';
import { getPersistedUserDisplayName, getPersistedUserRole } from './user-role';

export type AuthenticatedAppUser = {
  email: string;
  id: string;
  isAdmin: boolean;
  name: string | null;
  role: UserRole;
};

/**
 * Resolves the authenticated identity used by the protected app shell. Missing
 * sessions are redirected back to the public entry point.
 *
 * @returns The authenticated shell user required by protected app pages.
 */
export const getAuthenticatedAppUser = cache(async () => {
  const session = await auth();
  const user = await resolveAuthenticatedAppUser(session?.user);

  if (!user) {
    redirect(APP_ROUTES.home);
  }

  return user;
});

/**
 * Resolves the authenticated shell user when a public server-rendered surface is
 * visited by an already signed-in user.
 *
 * @returns The authenticated shell user, or `null` when no session is present.
 */
export const getOptionalAuthenticatedAppUser = cache(async () => {
  const session = await auth();

  return resolveAuthenticatedAppUser(session?.user);
});

async function resolveAuthenticatedAppUser(
  sessionUser:
    | { email?: string | null; id?: string | null; name?: string | null }
    | undefined,
): Promise<AuthenticatedAppUser | null> {
  const email = sessionUser?.email?.trim();
  const id = sessionUser?.id?.trim();
  const name = sessionUser?.name ?? null;

  if (!email || !id) {
    return null;
  }

  const [displayName, role] = await Promise.all([
    getPersistedUserDisplayName(id),
    getPersistedUserRole(id),
  ]);

  return {
    email,
    id,
    isAdmin: isAdminRole(role),
    name: displayName ?? name,
    role,
  } satisfies AuthenticatedAppUser;
}

/**
 * Ensures the current authenticated user can access admin-only surfaces.
 *
 * @returns The authenticated shell user after the admin access check passes.
 */
export async function requireAuthenticatedAdminAppUser() {
  const user = await getAuthenticatedAppUser();

  if (!user.isAdmin) {
    redirect(APP_ROUTES.dashboard);
  }

  return user;
}
