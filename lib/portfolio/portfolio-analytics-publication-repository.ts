/**
 * @fileoverview Generation fencing for portfolio analytics. The short profile
 * lock serializes publication with newer rebuilds and account erasure. It is
 * never held while replaying the portfolio or computing taxes.
 */
import 'server-only';
import { randomUUID } from 'node:crypto';
import type { Prisma } from '@/lib/generated/prisma/client';
import { prisma } from '@/lib/prisma';
import { PORTFOLIO_ANALYTICS_AGGREGATE_VERSION } from './portfolio-analytics-aggregate-constants';

type Scope = { profileId: string; portfolioAccountId?: string };
export type AnalyticsPublication = { generation: string };

/** Lock the parent first, in the same order used by account deletion. */
async function lockLiveProfile(
  tx: Prisma.TransactionClient,
  profileId: string,
) {
  const rows = await tx.$queryRaw<
    { id: string }[]
  >`SELECT id FROM "Profile" WHERE id=${profileId} AND "deletedAt" IS NULL FOR UPDATE`;
  return rows.length === 1;
}

/**
 * Reserve a version before reading source history. The stale reason doubles
 * as a transient ownership token until both timelines and the summary land.
 * @param input Profile or profile-owned account.
 * @returns Generation for this rebuild or null for a missing scope.
 */
export async function beginAnalyticsRebuild(input: Scope) {
  return prisma.$transaction(async (tx) => {
    if (!(await lockLiveProfile(tx, input.profileId))) return null;
    const generation = 'rebuilding:' + randomUUID();
    const update = { status: 'STALE' as const, staleReason: generation };
    const initial = {
      ...update,
      version: PORTFOLIO_ANALYTICS_AGGREGATE_VERSION,
      profileId: input.profileId,
    };
    if (input.portfolioAccountId !== undefined) {
      const ids = {
        profileId: input.profileId,
        portfolioAccountId: input.portfolioAccountId,
      };
      const account = await tx.portfolioAccount.findFirst({
        where: { id: input.portfolioAccountId, profileId: input.profileId },
        select: { id: true },
      });
      if (!account) return null;
      await tx.portfolioAccountAnalyticsAggregate.upsert({
        where: { profileId_portfolioAccountId: ids },
        create: { ...initial, ...ids },
        update,
        select: { id: true },
      });
    } else {
      await tx.portfolioProfileAnalyticsAggregate.upsert({
        where: { profileId: input.profileId },
        create: initial,
        update,
        select: { id: true },
      });
    }
    return generation;
  });
}

/**
 * Validate the generation under lock in the transaction that publishes it.
 * @param tx Current publishing transaction.
 * @param scope Profile or account ownership and generation.
 * @throws If the owner was erased or another rebuild took over.
 */
export async function assertAnalyticsPublication(
  tx: Prisma.TransactionClient,
  scope: Scope & AnalyticsPublication,
) {
  if (!(await lockLiveProfile(tx, scope.profileId)))
    throw new Error('Analytics profile no longer available.');

  const where = {
    profileId: scope.profileId,
    status: 'STALE' as const,
    staleReason: scope.generation,
  };
  const current =
    scope.portfolioAccountId !== undefined
      ? await tx.portfolioAccountAnalyticsAggregate.findFirst({
          where: { ...where, portfolioAccountId: scope.portfolioAccountId },
          select: { id: true },
        })
      : await tx.portfolioProfileAnalyticsAggregate.findFirst({
          where,
          select: { id: true },
        });
  if (!current) throw new Error('Analytics rebuild superseded.');
}
