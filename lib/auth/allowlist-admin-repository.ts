/**
 * @fileoverview Prisma-backed repository helpers for the admin allowlist
 * screen.
 */

import {
  createAllowlistEntry,
  removeAllowlistEntry,
  type CreateAllowlistEntryResult,
  type RemoveAllowlistEntryResult,
} from '@/lib/auth/allowlist-admin';
import { prisma } from '@/lib/prisma';

/**
 * Returns the allowlisted email entries shown in the admin screen.
 */
export async function listAllowlistEntries() {
  return prisma.allowedUser.findMany({
    orderBy: [{ email: 'asc' }],
    select: {
      id: true,
      email: true,
      note: true,
      createdAt: true,
      updatedAt: true,
    },
  });
}

/**
 * Creates an allowlist entry through the shared admin allowlist service using
 * the Prisma-backed repository implementation.
 */
export async function createPrismaAllowlistEntry(input: {
  email?: string | null;
  note?: string | null;
}): Promise<CreateAllowlistEntryResult> {
  return createAllowlistEntry(prisma, input);
}

/**
 * Removes an allowlist entry through the shared admin allowlist service using
 * the Prisma-backed repository implementation.
 */
export async function removePrismaAllowlistEntry(input: {
  id?: string | null;
}): Promise<RemoveAllowlistEntryResult> {
  return removeAllowlistEntry(prisma, input);
}
