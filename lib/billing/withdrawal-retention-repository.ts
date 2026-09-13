/**
 * @fileoverview Bounded retention purge for settled withdrawal declarations
 * and unreferenced express service-consent evidence.
 */

import 'server-only';

import { prisma } from '@/lib/prisma';

const RETENTION_YEARS = 5;
const MAX_PURGE_BATCH = 100;

type PurgeInput = {
  now: Date;
  take: number;
};

type PurgeResult = {
  deletedWithdrawals: number;
  deletedRefunds: number;
  deletedConsents: number;
};

/**
 * Deletes evidence older than five years only after withdrawal processing and
 * email submission have settled. Refund children are deleted with their parent
 * in one transaction. Pending, failed, manual-review or claimed operations and
 * consents referenced by any retained withdrawal are preserved.
 *
 * @param input Current server clock and per-table batch limit.
 * @returns Counts of permanently removed records, without personal details.
 */
export async function purgeExpiredWithdrawalEvidence(
  input: PurgeInput,
): Promise<PurgeResult> {
  const cutoff = new Date(input.now);
  cutoff.setUTCFullYear(cutoff.getUTCFullYear() - RETENTION_YEARS);
  const take = Math.max(1, Math.min(MAX_PURGE_BATCH, Math.floor(input.take)));
  const withdrawalWhere = {
    status: 'COMPLETED' as const,
    emailStatus: 'sent',
    emailMessageId: { not: null },
    emailSentAt: { not: null },
    claimToken: null,
    emailClaimToken: null,
    submittedAt: { lt: cutoff },
    refunds: { every: { status: 'succeeded' } },
  };

  return prisma.$transaction(async (transaction) => {
    const candidates = await transaction.billingWithdrawal.findMany({
      where: withdrawalWhere,
      orderBy: { submittedAt: 'asc' },
      take,
      select: { id: true },
    });

    let deletedWithdrawals = 0;
    let deletedRefunds = 0;
    for (const { id } of candidates) {
      const locked = await transaction.$queryRaw<{ id: string }[]>`
        SELECT "id" FROM "BillingWithdrawal"
        WHERE "id" = ${id}
        FOR UPDATE SKIP LOCKED
      `;
      if (locked.length === 0) continue;

      const refunds = await transaction.$queryRaw<{ status: string }[]>`
        SELECT "status" FROM "BillingWithdrawalRefund"
        WHERE "withdrawalId" = ${id}
        FOR UPDATE
      `;
      const stillEligible = await transaction.billingWithdrawal.findFirst({
        where: { ...withdrawalWhere, id },
        select: { id: true },
      });
      if (
        !stillEligible ||
        refunds.some((refund) => refund.status !== 'succeeded')
      ) {
        continue;
      }

      const deletedChildren =
        await transaction.billingWithdrawalRefund.deleteMany({
          where: { withdrawalId: id },
        });
      const deletedParent = await transaction.billingWithdrawal.deleteMany({
        where: { ...withdrawalWhere, id },
      });
      if (deletedParent.count !== 1) {
        throw new Error('Withdrawal retention state changed during purge.');
      }
      deletedRefunds += deletedChildren.count;
      deletedWithdrawals++;
    }

    const oldConsents = await transaction.$queryRaw<{ id: string }[]>`
      SELECT consent."id"
      FROM "BillingServiceConsent" AS consent
      WHERE consent."acceptedAt" < ${cutoff}
        AND NOT EXISTS (
          SELECT 1 FROM "BillingWithdrawal" AS withdrawal
          WHERE withdrawal."consentId" = consent."id"
        )
      ORDER BY consent."acceptedAt" ASC
      LIMIT ${take}
      FOR UPDATE OF consent SKIP LOCKED
    `;
    let deletedConsents = 0;
    for (const { id } of oldConsents) {
      deletedConsents += await transaction.$executeRaw`
        DELETE FROM "BillingServiceConsent" AS consent
        WHERE consent."id" = ${id}
          AND consent."acceptedAt" < ${cutoff}
          AND NOT EXISTS (
            SELECT 1 FROM "BillingWithdrawal" AS withdrawal
            WHERE withdrawal."consentId" = consent."id"
          )
      `;
    }

    return { deletedWithdrawals, deletedRefunds, deletedConsents };
  });
}
