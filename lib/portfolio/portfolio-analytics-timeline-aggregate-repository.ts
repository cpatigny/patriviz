/**
 * @fileoverview Repository for persisted portfolio analytics timeline points.
 *
 * Account-scoped reads always require `profileId` and `portfolioAccountId` so
 * timeline rows cannot be read by account id alone.
 */

import 'server-only';

import type { Prisma } from '@/lib/generated/prisma/client';
import { prisma } from '@/lib/prisma';
import {
  PORTFOLIO_ANALYTICS_AGGREGATE_STATUSES,
  PORTFOLIO_ANALYTICS_AGGREGATE_VERSION,
  type PortfolioAnalyticsTimelineGranularity,
  type PortfolioAnalyticsTimelineKind,
} from './portfolio-analytics-aggregate-constants';

export type PortfolioAnalyticsTimelineAggregatePoint<TValue = unknown> = {
  computedAt: Date | null;
  periodKey: string;
  value: TValue;
};

type TimelineAggregateInput = {
  granularity: PortfolioAnalyticsTimelineGranularity;
  kind: PortfolioAnalyticsTimelineKind;
  profileId: string;
};

type AccountTimelineAggregateInput = TimelineAggregateInput & {
  portfolioAccountId: string;
};

type TimelineAggregatePointInput<TValue> = {
  periodKey: string;
  value: TValue & Prisma.InputJsonValue;
};

/**
 * Replaces one account timeline kind with fresh/current points after verifying
 * the account belongs to the requested profile.
 *
 * @param input Profile/account scope plus materialized timeline points.
 * @returns True when the account exists and rows were replaced.
 */
export async function replaceFreshPrismaPortfolioAccountTimelineAggregate<
  TValue,
>(
  input: AccountTimelineAggregateInput & {
    computedAt?: Date | undefined;
    points: readonly TimelineAggregatePointInput<TValue>[];
  },
) {
  return prisma.$transaction(async (transaction) => {
    const account = await transaction.portfolioAccount.findFirst({
      select: { id: true },
      where: {
        id: input.portfolioAccountId,
        profileId: input.profileId,
      },
    });

    if (!account) {
      return false;
    }

    await transaction.portfolioAccountTimelineAggregate.deleteMany({
      where: {
        granularity: input.granularity,
        kind: input.kind,
        portfolioAccountId: input.portfolioAccountId,
        profileId: input.profileId,
      },
    });

    if (input.points.length > 0) {
      await transaction.portfolioAccountTimelineAggregate.createMany({
        data: input.points.map((point) => ({
          computedAt: input.computedAt ?? new Date(),
          granularity: input.granularity,
          kind: input.kind,
          periodKey: point.periodKey,
          portfolioAccountId: input.portfolioAccountId,
          profileId: input.profileId,
          status: PORTFOLIO_ANALYTICS_AGGREGATE_STATUSES.fresh,
          value: point.value,
          version: PORTFOLIO_ANALYTICS_AGGREGATE_VERSION,
        })),
      });
    }

    return true;
  });
}

/**
 * Replaces one profile timeline kind with fresh/current points.
 *
 * @param input Profile scope plus materialized timeline points.
 */
export async function replaceFreshPrismaPortfolioProfileTimelineAggregate<
  TValue,
>(
  input: TimelineAggregateInput & {
    computedAt?: Date | undefined;
    points: readonly TimelineAggregatePointInput<TValue>[];
  },
) {
  await prisma.$transaction(async (transaction) => {
    await transaction.portfolioProfileTimelineAggregate.deleteMany({
      where: {
        granularity: input.granularity,
        kind: input.kind,
        profileId: input.profileId,
      },
    });

    if (input.points.length > 0) {
      await transaction.portfolioProfileTimelineAggregate.createMany({
        data: input.points.map((point) => ({
          computedAt: input.computedAt ?? new Date(),
          granularity: input.granularity,
          kind: input.kind,
          periodKey: point.periodKey,
          profileId: input.profileId,
          status: PORTFOLIO_ANALYTICS_AGGREGATE_STATUSES.fresh,
          value: point.value,
          version: PORTFOLIO_ANALYTICS_AGGREGATE_VERSION,
        })),
      });
    }
  });
}

/**
 * Lists usable account timeline points for one profile-owned account.
 *
 * @param input Profile/account scope and timeline selector.
 * @returns Fresh/current timeline points sorted newest first.
 */
export async function listUsablePrismaPortfolioAccountTimelineAggregate<TValue>(
  input: AccountTimelineAggregateInput,
): Promise<PortfolioAnalyticsTimelineAggregatePoint<TValue>[]> {
  const rows = await prisma.portfolioAccountTimelineAggregate.findMany({
    orderBy: { periodKey: 'desc' },
    select: {
      computedAt: true,
      periodKey: true,
      value: true,
    },
    where: {
      granularity: input.granularity,
      kind: input.kind,
      portfolioAccountId: input.portfolioAccountId,
      profileId: input.profileId,
      status: PORTFOLIO_ANALYTICS_AGGREGATE_STATUSES.fresh,
      version: PORTFOLIO_ANALYTICS_AGGREGATE_VERSION,
    },
  });

  return rows.map((row) => ({
    computedAt: row.computedAt,
    periodKey: row.periodKey,
    value: row.value as TValue,
  }));
}

/**
 * Lists usable account timeline points for every active account in one profile.
 *
 * @param input Profile scope and timeline selector.
 * @returns Fresh/current account timeline points sorted by account then newest
 * period.
 */
export async function listUsablePrismaPortfolioAccountTimelineAggregatesByProfile<
  TValue,
>(input: TimelineAggregateInput): Promise<
  Array<
    PortfolioAnalyticsTimelineAggregatePoint<TValue> & {
      portfolioAccountId: string;
    }
  >
> {
  const rows = await prisma.portfolioAccountTimelineAggregate.findMany({
    orderBy: [{ portfolioAccountId: 'asc' }, { periodKey: 'desc' }],
    select: {
      computedAt: true,
      periodKey: true,
      portfolioAccountId: true,
      value: true,
    },
    where: {
      granularity: input.granularity,
      kind: input.kind,
      portfolioAccount: {
        isArchived: false,
      },
      profileId: input.profileId,
      status: PORTFOLIO_ANALYTICS_AGGREGATE_STATUSES.fresh,
      version: PORTFOLIO_ANALYTICS_AGGREGATE_VERSION,
    },
  });

  return rows.map((row) => ({
    computedAt: row.computedAt,
    periodKey: row.periodKey,
    portfolioAccountId: row.portfolioAccountId,
    value: row.value as TValue,
  }));
}

/**
 * Lists usable profile timeline points for one profile.
 *
 * @param input Profile scope and timeline selector.
 * @returns Fresh/current timeline points sorted newest first.
 */
export async function listUsablePrismaPortfolioProfileTimelineAggregate<TValue>(
  input: TimelineAggregateInput,
): Promise<PortfolioAnalyticsTimelineAggregatePoint<TValue>[]> {
  const rows = await prisma.portfolioProfileTimelineAggregate.findMany({
    orderBy: { periodKey: 'desc' },
    select: {
      computedAt: true,
      periodKey: true,
      value: true,
    },
    where: {
      granularity: input.granularity,
      kind: input.kind,
      profileId: input.profileId,
      status: PORTFOLIO_ANALYTICS_AGGREGATE_STATUSES.fresh,
      version: PORTFOLIO_ANALYTICS_AGGREGATE_VERSION,
    },
  });

  return rows.map((row) => ({
    computedAt: row.computedAt,
    periodKey: row.periodKey,
    value: row.value as TValue,
  }));
}
