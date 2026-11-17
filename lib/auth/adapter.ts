/**
 * @fileoverview Auth.js adapter wrapper that ensures every login identity is
 * linked to a stable Profile owner record at creation time.
 */

import { PrismaAdapter } from '@auth/prisma-adapter';
import type { Adapter } from '@auth/core/adapters';

import { createProfiledAuthAdapter as createWrappedProfiledAuthAdapter } from '@/lib/auth/profiled-adapter';

type ProfiledAuthDb = Parameters<typeof PrismaAdapter>[0];

/**
 * Wraps the official Prisma adapter so newly persisted auth users always get a
 * linked Profile row. This keeps business ownership separate from login
 * identity before any portfolio data is introduced.
 *
 * @param prisma Prisma client used by the official Auth.js adapter.
 * @returns An Auth.js adapter that provisions a linked Profile for each new
 * user.
 */
export function createProfiledAuthAdapter(
  prisma: ProfiledAuthDb,
  isAllowedEmail: (email: string | null | undefined) => Promise<boolean>,
): Adapter {
  return createWrappedProfiledAuthAdapter(
    PrismaAdapter(prisma),
    (data) => prisma.user.create({ data }),
    isAllowedEmail,
  );
}
