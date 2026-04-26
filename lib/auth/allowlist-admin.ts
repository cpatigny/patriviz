/**
 * @fileoverview Read helpers for the admin allowlist screen.
 */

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
