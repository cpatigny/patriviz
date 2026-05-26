/**
 * @fileoverview Maintenance repository for expired Auth.js database sessions.
 */

import 'server-only';

import { prisma } from '@/lib/prisma';

export type CleanupExpiredAuthSessionsInput = {
  now: Date;
};

export type CleanupExpiredAuthSessionsResult = {
  deletedSessions: number;
};

/**
 * Deletes Auth.js database sessions that expired before the supplied clock.
 *
 * @param input Current cleanup clock.
 * @returns Number of expired session rows removed.
 */
export async function cleanupExpiredAuthSessions(
  input: CleanupExpiredAuthSessionsInput,
): Promise<CleanupExpiredAuthSessionsResult> {
  const deletedSessions = await prisma.session.deleteMany({
    where: {
      expires: {
        lt: input.now,
      },
    },
  });

  return { deletedSessions: deletedSessions.count };
}
