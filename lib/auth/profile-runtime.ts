/**
 * @fileoverview Runtime helper for resolving the current authenticated
 * Profile owner from Auth.js session state.
 */

import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';

import { type CurrentProfile, resolveCurrentProfile } from './profile';

/**
 * Returns the current authenticated Profile owner for server-side app code.
 */
export async function getCurrentProfile(): Promise<CurrentProfile | null> {
  const session = await auth();

  return resolveCurrentProfile(prisma, session?.user?.email);
}
