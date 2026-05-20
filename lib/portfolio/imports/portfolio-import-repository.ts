/**
 * @fileoverview Prisma-backed repository for staged portfolio CSV imports.
 */

import 'server-only';

import type { Prisma } from '@/lib/generated/prisma/client';

/**
 * Deletes every staged portfolio import batch owned by one profile. Import rows
 * cascade from their batch.
 *
 * @param transaction Prisma transaction client used by the caller's atomic
 * account-deletion workflow.
 * @param profileId Profile whose import batches should be removed.
 * @returns Prisma delete result for the removed import batches.
 */
export async function deletePrismaPortfolioImportBatchesByProfileIdInTransaction(
  transaction: Prisma.TransactionClient,
  profileId: string,
) {
  return transaction.portfolioImportBatch.deleteMany({
    where: { profileId },
  });
}
