/**
 * @fileoverview Maintenance repository for expired Auth.js database sessions.
 */

import 'server-only';

import { prisma } from '@/lib/prisma';

export type CleanupExpiredAuthSessionsInput = {
  now: Date;
  take: number;
};

export type CleanupExpiredAuthSessionsResult = {
  deletedSessions: number;
};

/**
 * Deletes Auth.js database sessions that expired before the supplied clock in
 * a bounded batch.
 *
 * @param input Current cleanup clock and maximum rows to delete.
 * @returns Number of expired session rows removed.
 */
export async function cleanupExpiredAuthSessions(
  input: CleanupExpiredAuthSessionsInput,
): Promise<CleanupExpiredAuthSessionsResult> {
  const take = Math.max(1, input.take);

  return prisma.$transaction(async (transaction) => {
    const expiredSessions = await transaction.session.findMany({
      orderBy: { expires: 'asc' },
      select: { id: true },
      take,
      where: {
        expires: {
          lt: input.now,
        },
      },
    });
    const sessionIds = expiredSessions.map((session) => session.id);

    if (sessionIds.length === 0) {
      return { deletedSessions: 0 };
    }

    const deletedSessions = await transaction.session.deleteMany({
      where: { id: { in: sessionIds } },
    });

    return { deletedSessions: deletedSessions.count };
  });
}
