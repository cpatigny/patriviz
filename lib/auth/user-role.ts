/**
 * @fileoverview Read helpers for persisted user roles used by server-rendered
 * auth surfaces.
 */

import { USER_ROLES } from '@/lib/constants/auth';
import { prisma } from '@/lib/prisma';
/**
 * Returns the stored role for a signed-in user id. Missing users fall back
 * to USER so protected pages can render a conservative default.
 *
 * @param userId Candidate persisted Auth.js user id.
 * @returns The persisted role or the conservative USER fallback.
 */
export async function getPersistedUserRole(userId?: string | null) {
  const normalizedUserId = userId?.trim();

  if (!normalizedUserId) {
    return USER_ROLES.user;
  }

  const user = await prisma.user.findFirst({
    where: {
      deletedAt: null,
      id: normalizedUserId,
    },
    select: { role: true },
  });

  return user?.role ?? USER_ROLES.user;
}

/**
 * Returns the profile display name stored for a signed-in user id.
 *
 * @param userId Candidate persisted Auth.js user id.
 * @returns Persisted profile display name, or `null` when none is configured.
 */
export async function getPersistedUserDisplayName(userId?: string | null) {
  const normalizedUserId = userId?.trim();

  if (!normalizedUserId) {
    return null;
  }

  const user = await prisma.user.findFirst({
    where: {
      deletedAt: null,
      id: normalizedUserId,
      profile: {
        deletedAt: null,
      },
    },
    select: {
      profile: {
        select: {
          displayName: true,
        },
      },
    },
  });

  return user?.profile.displayName ?? null;
}
