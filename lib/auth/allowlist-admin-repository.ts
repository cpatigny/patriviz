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

const allowlistRepository = {
  createAllowlistEntry(input: { email: string; note: string | null }) {
    return prisma.allowedUser.create({
      data: input,
      select: {
        id: true,
        email: true,
        note: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  },
  deleteAllowlistEntryById(id: string) {
    return prisma.allowedUser.delete({
      where: { id },
      select: { id: true, email: true },
    });
  },
  findAllowlistEntryByEmail(email: string) {
    return prisma.allowedUser.findUnique({
      where: { email },
      select: { id: true },
    });
  },
  findAllowlistEntryById(id: string) {
    return prisma.allowedUser.findUnique({
      where: { id },
      select: { id: true, email: true },
    });
  },
};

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
 *
 * @param input Raw allowlist entry payload coming from the admin surface.
 * @returns The normalized service result for create allowlist entry.
 */
export async function createPrismaAllowlistEntry(input: {
  email?: string | null;
  note?: string | null;
}): Promise<CreateAllowlistEntryResult> {
  return createAllowlistEntry(allowlistRepository, input);
}

/**
 * Removes an allowlist entry through the shared admin allowlist service using
 * the Prisma-backed repository implementation.
 *
 * @param input Raw allowlist entry identifier coming from the admin surface.
 * @returns The normalized service result for remove allowlist entry.
 */
export async function removePrismaAllowlistEntry(input: {
  currentAdminEmail?: string | null;
  id?: string | null;
}): Promise<RemoveAllowlistEntryResult> {
  return removeAllowlistEntry(allowlistRepository, input);
}
