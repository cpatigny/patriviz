/**
 * @fileoverview Read helpers for persisted user roles used by server-rendered
 * auth surfaces.
 */

import { USER_ROLES } from '@/lib/constants/auth';
import { prisma } from '@/lib/prisma';
import { normalizeEmail } from '@/lib/auth/email';

/**
 * Returns the stored role for a signed-in user email. Missing users fall back
 * to USER so protected pages can render a conservative default.
 *
 * @param email Candidate authenticated email.
 * @returns The persisted role or the conservative USER fallback.
 */
export async function getPersistedUserRole(email?: string | null) {
  const normalizedEmail = normalizeEmail(email);

  if (!normalizedEmail) {
    return USER_ROLES.user;
  }

  const user = await prisma.user.findFirst({
    where: {
      deletedAt: null,
      email: normalizedEmail,
    },
    select: { role: true },
  });

  return user?.role ?? USER_ROLES.user;
}

/**
 * Returns the profile display name stored for a signed-in user email.
 *
 * @param email Candidate authenticated email.
 * @returns Persisted profile display name, or `null` when none is configured.
 */
export async function getPersistedUserDisplayName(email?: string | null) {
  const normalizedEmail = normalizeEmail(email);

  if (!normalizedEmail) {
    return null;
  }

  const user = await prisma.user.findFirst({
    where: {
      deletedAt: null,
      email: normalizedEmail,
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
