/**
 * @fileoverview Repository for persisted portfolio analytics timeline points.
 *
 * Account-scoped reads always require `profileId` and `portfolioAccountId` so
 * timeline rows cannot be read by account id alone.
 */

import 'server-only';
import {
  assertAnalyticsPublication,
  type AnalyticsPublication,
} from './portfolio-analytics-publication-repository';

import type { z } from 'zod';
import {
  accountTimelinePointSchema,
  profileTimelinePointSchema,
  investmentTimelinePointSchema,
} from './portfolio-analytics-schemas';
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

const published = {
  is: {
    status: PORTFOLIO_ANALYTICS_AGGREGATE_STATUSES.fresh,
    version: PORTFOLIO_ANALYTICS_AGGREGATE_VERSION,
  },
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
  input: AccountTimelineAggregateInput &
    AnalyticsPublication & {
      computedAt?: Date | undefined;
      points: readonly TimelineAggregatePointInput<TValue>[];
    },
) {
  return prisma.$transaction(async (transaction) => {
    await assertAnalyticsPublication(transaction, input);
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
  input: TimelineAggregateInput &
    AnalyticsPublication & {
      computedAt?: Date | undefined;
      points: readonly TimelineAggregatePointInput<TValue>[];
    },
) {
  await prisma.$transaction(async (transaction) => {
    await assertAnalyticsPublication(transaction, input);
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
export async function listUsablePrismaPortfolioAccountTimelineAggregate(
  input: AccountTimelineAggregateInput & { kind: 'WEALTH' },
): Promise<
  Array<
    PortfolioAnalyticsTimelineAggregatePoint<
      z.output<typeof accountTimelinePointSchema>
    >
  >
>;
export async function listUsablePrismaPortfolioAccountTimelineAggregate(
  input: AccountTimelineAggregateInput & { kind: 'INVESTMENT_VALUE' },
): Promise<
  Array<
    PortfolioAnalyticsTimelineAggregatePoint<
      z.output<typeof investmentTimelinePointSchema>
    >
  >
>;
export async function listUsablePrismaPortfolioAccountTimelineAggregate(
  input: AccountTimelineAggregateInput,
) {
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
      portfolioAccount: { analyticsAggregate: published },
      portfolioAccountId: input.portfolioAccountId,
      profileId: input.profileId,
      status: PORTFOLIO_ANALYTICS_AGGREGATE_STATUSES.fresh,
      version: PORTFOLIO_ANALYTICS_AGGREGATE_VERSION,
    },
  });

  return parsePoints(
    rows,
    input.kind === 'WEALTH'
      ? accountTimelinePointSchema
      : investmentTimelinePointSchema,
  );
}

/**
 * Lists usable account timeline points for every active account in one profile.
 *
 * @param input Profile scope and timeline selector.
 * @returns Fresh/current account timeline points sorted by account then newest
 * period.
 */
export async function listUsablePrismaPortfolioAccountTimelineAggregatesByProfile(
  input: TimelineAggregateInput & { kind: 'WEALTH' },
): Promise<
  Array<
    PortfolioAnalyticsTimelineAggregatePoint<
      z.output<typeof accountTimelinePointSchema>
    > & { portfolioAccountId: string }
  >
>;
export async function listUsablePrismaPortfolioAccountTimelineAggregatesByProfile(
  input: TimelineAggregateInput & { kind: 'INVESTMENT_VALUE' },
): Promise<
  Array<
    PortfolioAnalyticsTimelineAggregatePoint<
      z.output<typeof investmentTimelinePointSchema>
    > & { portfolioAccountId: string }
  >
>;
export async function listUsablePrismaPortfolioAccountTimelineAggregatesByProfile(
  input: TimelineAggregateInput,
) {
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
        analyticsAggregate: published,
      },
      profileId: input.profileId,
      status: PORTFOLIO_ANALYTICS_AGGREGATE_STATUSES.fresh,
      version: PORTFOLIO_ANALYTICS_AGGREGATE_VERSION,
    },
  });

  return parsePoints(
    rows,
    input.kind === 'WEALTH'
      ? accountTimelinePointSchema
      : investmentTimelinePointSchema,
  );
}

/**
 * Lists usable profile timeline points for one profile.
 *
 * @param input Profile scope and timeline selector.
 * @returns Fresh/current timeline points sorted newest first.
 */
export async function listUsablePrismaPortfolioProfileTimelineAggregate(
  input: TimelineAggregateInput & { kind: 'WEALTH' },
): Promise<
  Array<
    PortfolioAnalyticsTimelineAggregatePoint<
      z.output<typeof profileTimelinePointSchema>
    >
  >
>;
export async function listUsablePrismaPortfolioProfileTimelineAggregate(
  input: TimelineAggregateInput & { kind: 'INVESTMENT_VALUE' },
): Promise<
  Array<
    PortfolioAnalyticsTimelineAggregatePoint<
      z.output<typeof investmentTimelinePointSchema>
    >
  >
>;
export async function listUsablePrismaPortfolioProfileTimelineAggregate(
  input: TimelineAggregateInput,
) {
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
      profile: { portfolioProfileAnalyticsAggregate: published },
      profileId: input.profileId,
      status: PORTFOLIO_ANALYTICS_AGGREGATE_STATUSES.fresh,
      version: PORTFOLIO_ANALYTICS_AGGREGATE_VERSION,
    },
  });

  return parsePoints(
    rows,
    input.kind === 'WEALTH'
      ? profileTimelinePointSchema
      : investmentTimelinePointSchema,
  );
}

/** Reject the entire history on a malformed point to prevent misleading gaps. */
function parsePoints<
  TRow extends { value: unknown; periodKey: string },
  TSchema extends z.ZodType<{ valuedAt: string }>,
>(rows: TRow[], schema: TSchema) {
  const points: Array<Omit<TRow, 'value'> & { value: z.output<TSchema> }> = [];
  for (const { value, ...row } of rows) {
    const parsed = schema.safeParse(value);
    if (!parsed.success || parsed.data.valuedAt.slice(0, 10) !== row.periodKey)
      return [];
    points.push({ ...row, value: parsed.data });
  }
  return points;
}
