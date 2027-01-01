/**
 * @fileoverview Repository for persisted portfolio analytics aggregate rows.
 *
 * All account-scoped reads and writes require both `profileId` and
 * `portfolioAccountId` so callers never rely on an account identifier alone for
 * ownership isolation.
 */

import 'server-only';
import {
  assertAnalyticsPublication,
  type AnalyticsPublication,
} from './portfolio-analytics-publication-repository';

import { aggregateJsonSchema } from './portfolio-analytics-schemas';
import { prisma } from '@/lib/prisma';
import {
  PORTFOLIO_ANALYTICS_AGGREGATE_STATUSES,
  PORTFOLIO_ANALYTICS_AGGREGATE_VERSION,
  type PortfolioAnalyticsAggregateStatus,
} from './portfolio-analytics-aggregate-constants';
import type { PortfolioMaterializedAnnualPerformance } from './portfolio-annual-performance';
import type { PortfolioAssetAllocation } from './portfolio-asset-allocation';
import type {
  PortfolioTaxEstimateSummary,
  PortfolioUnrealizedGainTaxEstimateSummary,
} from './tax/estimates/portfolio-tax-estimates';

export type PortfolioAnalyticsAggregateProfileTaxSettings = {
  id: string;
  taxCapitalLossCarryforwardAmount: string | null;
  taxCapitalLossCarryforwardTaxYear: number | null;
  taxCapitalLossCarryforwards: {
    amount: string;
    notes: string | null;
    taxYear: number;
  }[];
  taxHouseholdStatus: 'COUPLE' | 'SINGLE' | null;
  taxMarginalIncomeRate:
    | 'RATE_0'
    | 'RATE_11'
    | 'RATE_30'
    | 'RATE_41'
    | 'RATE_45'
    | null;
};

type PersistPortfolioAnalyticsAggregateData = {
  annualPerformance?: unknown;
  assetAllocation?: unknown;
  cashBalance?: string;
  feesTotal?: string;
  incomeTotal?: string;
  latestCashBalance?: string | null;
  latestPositionValue?: string | null;
  latestTotalValue?: string | null;
  latestValuedAt?: Date | null;
  netCashContributions?: string;
  realizedGainLossAmount?: string | null;
  realizedGainLossCostBasis?: string | null;
  realizedGainLossDirectFees?: string | null;
  realizedGainLossExcludedCount?: number | null;
  realizedGainLossSalesProceeds?: string | null;
  realizedGainLossTransactionCount?: number | null;
  taxTrackingSummary?: unknown;
  unrealizedGainLossAmount?: string | null;
  unrealizedGainLossRate?: string | null;
  unrealizedGainTaxTrackingSummary?: unknown;
};

export type PortfolioAnalyticsAggregateSummary = {
  annualPerformance: PortfolioMaterializedAnnualPerformance | null;
  assetAllocation: PortfolioAssetAllocation | null;
  cashBalance: string;
  computedAt: Date | null;
  feesTotal: string;
  id: string;
  incomeTotal: string;
  lastError: string | null;
  latestCashBalance: string | null;
  latestPositionValue: string | null;
  latestTotalValue: string | null;
  latestValuedAt: Date | null;
  netCashContributions: string;
  profileId: string;
  realizedGainLossAmount: string | null;
  realizedGainLossCostBasis: string | null;
  realizedGainLossDirectFees: string | null;
  realizedGainLossExcludedCount: number | null;
  realizedGainLossSalesProceeds: string | null;
  realizedGainLossTransactionCount: number | null;
  staleReason: string | null;
  status: PortfolioAnalyticsAggregateStatus;
  taxTrackingSummary: PortfolioTaxEstimateSummary | null;
  unrealizedGainLossAmount: string | null;
  unrealizedGainLossRate: string | null;
  unrealizedGainTaxTrackingSummary: PortfolioUnrealizedGainTaxEstimateSummary | null;
  version: number;
};

export type PortfolioAccountAnalyticsAggregateSummary =
  PortfolioAnalyticsAggregateSummary & {
    portfolioAccountId: string;
  };

type AccountAggregateInput = {
  portfolioAccountId: string;
  profileId: string;
};

type ProfileAggregateInput = {
  profileId: string;
};

export type PortfolioAccountAnalyticsAggregateCoverage = {
  activeAccountIds: string[];
  expiredAccountIds?: string[];
  aggregates: PortfolioAccountAnalyticsAggregateSummary[];
};

/**
 * Lists profile ids that currently own at least one non-deleted portfolio
 * account. This is intentionally profile-scoped for owner-only rebuilds.
 *
 * @returns Profile ids in stable order for resumable admin display.
 */
export async function listPrismaPortfolioAnalyticsAggregateProfileIds(): Promise<
  string[]
> {
  const profiles = await prisma.profile.findMany({
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: { id: true },
    where: {
      deletedAt: null,
      portfolioAccounts: {
        some: {},
      },
    },
  });

  return profiles.map((profile) => profile.id);
}

/**
 * Reads the tax settings required by portfolio aggregate calculations for one
 * live profile.
 *
 * @param profileId Profile identifier used as the only lookup key.
 * @returns Tax settings, or null when the profile is absent/deleted.
 */
export async function findPrismaPortfolioAnalyticsAggregateProfileTaxSettings(
  profileId: string,
): Promise<PortfolioAnalyticsAggregateProfileTaxSettings | null> {
  const profile = await prisma.profile.findFirst({
    select: {
      id: true,
      taxCapitalLossCarryforwards: {
        orderBy: { taxYear: 'asc' },
        select: {
          amount: true,
          notes: true,
          taxYear: true,
        },
      },
      taxCapitalLossCarryforwardAmount: true,
      taxCapitalLossCarryforwardTaxYear: true,
      taxHouseholdStatus: true,
      taxMarginalIncomeRate: true,
    },
    where: {
      deletedAt: null,
      id: profileId,
    },
  });

  if (!profile) {
    return null;
  }

  return {
    ...profile,
    taxCapitalLossCarryforwards: profile.taxCapitalLossCarryforwards.map(
      (carryforward) => ({
        ...carryforward,
        amount: carryforward.amount.toString(),
      }),
    ),
    taxCapitalLossCarryforwardAmount:
      profile.taxCapitalLossCarryforwardAmount?.toString() ?? null,
  };
}

/**
 * Lists active account ids for one profile together with their usable
 * account-level analytics aggregates.
 *
 * @param input Profile identifier used for account ownership isolation.
 * @returns Active account ids and the subset that has fresh/current aggregate
 * rows.
 */
export async function listPrismaActivePortfolioAccountAnalyticsAggregateCoverage(
  input: ProfileAggregateInput,
): Promise<PortfolioAccountAnalyticsAggregateCoverage> {
  const accounts = await prisma.portfolioAccount.findMany({
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: {
      analyticsAggregate: true,
      id: true,
    },
    where: {
      isArchived: false,
      profileId: input.profileId,
    },
  });

  const expiredAccountIds: string[] = [];
  return {
    expiredAccountIds,
    activeAccountIds: accounts.map((account) => account.id),
    aggregates: accounts.flatMap((account) => {
      if (
        account.analyticsAggregate?.status === 'FRESH' &&
        account.analyticsAggregate.version !==
          PORTFOLIO_ANALYTICS_AGGREGATE_VERSION
      )
        expiredAccountIds.push(account.id);
      if (
        !account.analyticsAggregate ||
        account.analyticsAggregate.status !==
          PORTFOLIO_ANALYTICS_AGGREGATE_STATUSES.fresh ||
        account.analyticsAggregate.version !==
          PORTFOLIO_ANALYTICS_AGGREGATE_VERSION ||
        account.analyticsAggregate.realizedGainLossTransactionCount === null ||
        account.analyticsAggregate.realizedGainLossExcludedCount === null
      ) {
        return [];
      }

      const row = mapAccountAggregateRecord(account.analyticsAggregate);
      if (isCurrent(row)) return [row];
      expiredAccountIds.push(account.id);
      return [];
    }),
  };
}

/**
 * Reads one account aggregate within an explicit profile ownership scope.
 *
 * @param input Profile and account identifiers used for isolation.
 * @returns The persisted aggregate row, or null when absent/inaccessible.
 */
export async function findPrismaPortfolioAccountAnalyticsAggregate(
  input: AccountAggregateInput,
): Promise<PortfolioAccountAnalyticsAggregateSummary | null> {
  const aggregate = await prisma.portfolioAccountAnalyticsAggregate.findFirst({
    where: {
      portfolioAccountId: input.portfolioAccountId,
      profileId: input.profileId,
    },
  });

  return aggregate ? mapAccountAggregateRecord(aggregate) : null;
}

/**
 * Reads one account aggregate only when it is fresh and matches the current
 * aggregate schema version.
 *
 * @param input Profile and account identifiers used for isolation.
 * @returns The usable aggregate row, or null when fallback is required.
 */
export async function findUsablePrismaPortfolioAccountAnalyticsAggregate(
  input: AccountAggregateInput,
): Promise<PortfolioAccountAnalyticsAggregateSummary | null> {
  const aggregate = await prisma.portfolioAccountAnalyticsAggregate.findFirst({
    where: {
      portfolioAccountId: input.portfolioAccountId,
      profileId: input.profileId,
      realizedGainLossExcludedCount: {
        not: null,
      },
      realizedGainLossTransactionCount: {
        not: null,
      },
      status: PORTFOLIO_ANALYTICS_AGGREGATE_STATUSES.fresh,
      version: PORTFOLIO_ANALYTICS_AGGREGATE_VERSION,
    },
  });

  const row = aggregate ? mapAccountAggregateRecord(aggregate) : null;
  return row && isCurrent(row) ? row : null;
}

/**
 * Reads one profile aggregate by profile scope.
 *
 * @param input Profile identifier used for isolation.
 * @returns The persisted aggregate row, or null when absent.
 */
export async function findPrismaPortfolioProfileAnalyticsAggregate(
  input: ProfileAggregateInput,
): Promise<PortfolioAnalyticsAggregateSummary | null> {
  const aggregate = await prisma.portfolioProfileAnalyticsAggregate.findUnique({
    where: {
      profileId: input.profileId,
    },
  });

  return aggregate ? mapAggregateRecord(aggregate) : null;
}

/**
 * Reads one profile aggregate only when it is fresh and matches the current
 * aggregate schema version.
 *
 * @param input Profile identifier used for isolation.
 * @returns The usable aggregate row, or null when fallback is required.
 */
export async function findUsablePrismaPortfolioProfileAnalyticsAggregate(
  input: ProfileAggregateInput,
): Promise<PortfolioAnalyticsAggregateSummary | null> {
  const aggregate = await prisma.portfolioProfileAnalyticsAggregate.findFirst({
    where: {
      profileId: input.profileId,
      realizedGainLossExcludedCount: {
        not: null,
      },
      realizedGainLossTransactionCount: {
        not: null,
      },
      status: PORTFOLIO_ANALYTICS_AGGREGATE_STATUSES.fresh,
      version: PORTFOLIO_ANALYTICS_AGGREGATE_VERSION,
    },
  });

  const row = aggregate ? mapAggregateRecord(aggregate) : null;
  return row && isCurrent(row) ? row : null;
}

/**
 * Upserts a fresh account aggregate after first verifying that the target
 * account belongs to the requested profile.
 *
 * @param input Scoped account identifiers plus aggregate payload.
 * @returns The fresh aggregate row, or null when the account is inaccessible.
 */
export async function upsertFreshPrismaPortfolioAccountAnalyticsAggregate(
  input: AccountAggregateInput &
    AnalyticsPublication & {
      computedAt?: Date | undefined;
      data?: PersistPortfolioAnalyticsAggregateData | undefined;
    },
): Promise<PortfolioAccountAnalyticsAggregateSummary | null> {
  return prisma.$transaction(async (transaction) => {
    await assertAnalyticsPublication(transaction, input);
    const account = await transaction.portfolioAccount.findFirst({
      select: {
        id: true,
      },
      where: {
        id: input.portfolioAccountId,
        profileId: input.profileId,
      },
    });

    if (!account) {
      return null;
    }

    const aggregate =
      await transaction.portfolioAccountAnalyticsAggregate.upsert({
        create: {
          portfolioAccountId: input.portfolioAccountId,
          profileId: input.profileId,
          ...createFreshAggregatePersistenceData(input),
        },
        update: createFreshAggregatePersistenceData(input),
        where: {
          profileId_portfolioAccountId: {
            portfolioAccountId: input.portfolioAccountId,
            profileId: input.profileId,
          },
        },
      });

    return mapAccountAggregateRecord(aggregate);
  });
}

/**
 * Upserts a fresh profile aggregate.
 *
 * @param input Profile identifier plus aggregate payload.
 * @returns The fresh aggregate row.
 */
export async function upsertFreshPrismaPortfolioProfileAnalyticsAggregate(
  input: ProfileAggregateInput &
    AnalyticsPublication & {
      computedAt?: Date | undefined;
      data?: PersistPortfolioAnalyticsAggregateData | undefined;
    },
): Promise<PortfolioAnalyticsAggregateSummary> {
  return prisma.$transaction(async (transaction) => {
    await assertAnalyticsPublication(transaction, input);
    const aggregate =
      await transaction.portfolioProfileAnalyticsAggregate.upsert({
        create: {
          profileId: input.profileId,
          ...createFreshAggregatePersistenceData(input),
        },
        update: createFreshAggregatePersistenceData(input),
        where: {
          profileId: input.profileId,
        },
      });

    return mapAggregateRecord(aggregate);
  });
}

/**
 * Marks account aggregates stale for a single profile.
 *
 * @param input Profile scope, account ids, and stale reason.
 * @returns Number of account aggregate rows updated.
 */
export async function markPrismaPortfolioAccountAnalyticsAggregatesStale(input: {
  portfolioAccountIds: readonly string[];
  profileId: string;
  reason: string;
}) {
  if (input.portfolioAccountIds.length === 0) {
    return 0;
  }

  const result = await prisma.portfolioAccountAnalyticsAggregate.updateMany({
    data: {
      staleReason: input.reason,
      status: PORTFOLIO_ANALYTICS_AGGREGATE_STATUSES.stale,
    },
    where: {
      portfolioAccountId: {
        in: [...new Set(input.portfolioAccountIds)],
      },
      profileId: input.profileId,
    },
  });

  return result.count;
}

/**
 * Marks one profile aggregate stale.
 *
 * @param input Profile scope and stale reason.
 * @returns True when an existing row was marked stale.
 */
export async function markPrismaPortfolioProfileAnalyticsAggregateStale(input: {
  profileId: string;
  reason: string;
}) {
  const result = await prisma.portfolioProfileAnalyticsAggregate.updateMany({
    data: {
      staleReason: input.reason,
      status: PORTFOLIO_ANALYTICS_AGGREGATE_STATUSES.stale,
    },
    where: {
      profileId: input.profileId,
    },
  });

  return result.count > 0;
}

/**
 * Records a failed account aggregate recompute after profile ownership has
 * been verified.
 *
 * @param input Scoped account identifiers plus non-sensitive error message.
 * @returns The failed aggregate row, or null when the account is inaccessible.
 */
export async function markPrismaPortfolioAccountAnalyticsAggregateFailed(
  input: AccountAggregateInput &
    AnalyticsPublication & {
      error: string;
    },
): Promise<PortfolioAccountAnalyticsAggregateSummary | null> {
  return prisma.$transaction(async (transaction) => {
    await assertAnalyticsPublication(transaction, input);
    const account = await transaction.portfolioAccount.findFirst({
      select: {
        id: true,
      },
      where: {
        id: input.portfolioAccountId,
        profileId: input.profileId,
      },
    });

    if (!account) {
      return null;
    }

    const aggregate =
      await transaction.portfolioAccountAnalyticsAggregate.upsert({
        create: {
          lastError: input.error,
          staleReason: null,
          portfolioAccountId: input.portfolioAccountId,
          profileId: input.profileId,
          status: PORTFOLIO_ANALYTICS_AGGREGATE_STATUSES.failed,
          version: PORTFOLIO_ANALYTICS_AGGREGATE_VERSION,
        },
        update: {
          lastError: input.error,
          staleReason: null,
          status: PORTFOLIO_ANALYTICS_AGGREGATE_STATUSES.failed,
        },
        where: {
          profileId_portfolioAccountId: {
            portfolioAccountId: input.portfolioAccountId,
            profileId: input.profileId,
          },
        },
      });

    return mapAccountAggregateRecord(aggregate);
  });
}

/**
 * Records a failed profile aggregate recompute.
 *
 * @param input Profile scope plus non-sensitive error message.
 * @returns The failed aggregate row.
 */
export async function markPrismaPortfolioProfileAnalyticsAggregateFailed(
  input: AnalyticsPublication & {
    error: string;
    profileId: string;
  },
): Promise<PortfolioAnalyticsAggregateSummary> {
  return prisma.$transaction(async (transaction) => {
    await assertAnalyticsPublication(transaction, input);
    const aggregate =
      await transaction.portfolioProfileAnalyticsAggregate.upsert({
        create: {
          lastError: input.error,
          staleReason: null,
          profileId: input.profileId,
          status: PORTFOLIO_ANALYTICS_AGGREGATE_STATUSES.failed,
          version: PORTFOLIO_ANALYTICS_AGGREGATE_VERSION,
        },
        update: {
          lastError: input.error,
          staleReason: null,
          status: PORTFOLIO_ANALYTICS_AGGREGATE_STATUSES.failed,
        },
        where: {
          profileId: input.profileId,
        },
      });

    return mapAggregateRecord(aggregate);
  });
}

function createFreshAggregatePersistenceData(input: {
  computedAt?: Date | undefined;
  data?: PersistPortfolioAnalyticsAggregateData | undefined;
}) {
  return {
    ...createOptionalAggregatePersistenceData(input.data),
    computedAt: input.computedAt ?? new Date(),
    lastError: null,
    staleReason: null,
    status: PORTFOLIO_ANALYTICS_AGGREGATE_STATUSES.fresh,
    version: PORTFOLIO_ANALYTICS_AGGREGATE_VERSION,
  };
}

function createOptionalAggregatePersistenceData(
  data: PersistPortfolioAnalyticsAggregateData | undefined,
) {
  return Object.fromEntries(
    Object.entries(data ?? {}).filter(([, value]) => value !== undefined),
  );
}

function mapAccountAggregateRecord(
  aggregate: PortfolioAccountAnalyticsAggregateRecord,
): PortfolioAccountAnalyticsAggregateSummary {
  return {
    ...mapAggregateRecord(aggregate),
    portfolioAccountId: aggregate.portfolioAccountId,
  };
}

function mapAggregateRecord(
  aggregate: PortfolioAnalyticsAggregateRecord,
): PortfolioAnalyticsAggregateSummary {
  const parsed = aggregateJsonSchema.safeParse(aggregate);
  return {
    annualPerformance: parsed.data?.annualPerformance ?? null,
    assetAllocation: parsed.data?.assetAllocation ?? null,
    cashBalance: formatDecimalString(aggregate.cashBalance),
    computedAt: aggregate.computedAt,
    feesTotal: formatDecimalString(aggregate.feesTotal),
    id: aggregate.id,
    incomeTotal: formatDecimalString(aggregate.incomeTotal),
    lastError: aggregate.lastError,
    latestCashBalance: formatNullableDecimalString(aggregate.latestCashBalance),
    latestPositionValue: formatNullableDecimalString(
      aggregate.latestPositionValue,
    ),
    latestTotalValue: formatNullableDecimalString(aggregate.latestTotalValue),
    latestValuedAt: aggregate.latestValuedAt,
    netCashContributions: formatDecimalString(aggregate.netCashContributions),
    profileId: aggregate.profileId,
    realizedGainLossAmount: formatNullableDecimalString(
      aggregate.realizedGainLossAmount,
    ),
    realizedGainLossCostBasis: formatNullableDecimalString(
      aggregate.realizedGainLossCostBasis,
    ),
    realizedGainLossDirectFees: formatNullableDecimalString(
      aggregate.realizedGainLossDirectFees,
    ),
    realizedGainLossExcludedCount:
      aggregate.realizedGainLossExcludedCount ?? null,
    realizedGainLossSalesProceeds: formatNullableDecimalString(
      aggregate.realizedGainLossSalesProceeds,
    ),
    realizedGainLossTransactionCount:
      aggregate.realizedGainLossTransactionCount ?? null,
    staleReason: aggregate.staleReason,
    status: parsed.success
      ? aggregate.status
      : PORTFOLIO_ANALYTICS_AGGREGATE_STATUSES.stale,
    taxTrackingSummary: parsed.data?.taxTrackingSummary ?? null,
    unrealizedGainLossAmount: formatNullableDecimalString(
      aggregate.unrealizedGainLossAmount,
    ),
    unrealizedGainLossRate: formatNullableDecimalString(
      aggregate.unrealizedGainLossRate,
    ),
    unrealizedGainTaxTrackingSummary:
      parsed.data?.unrealizedGainTaxTrackingSummary ?? null,
    version: aggregate.version,
  };
}

function formatNullableDecimalString(value: DecimalLike | null | undefined) {
  return value === null || value === undefined
    ? null
    : formatDecimalString(value);
}

function formatDecimalString(value: DecimalLike) {
  return value.toString();
}

/** Tax eligibility and annual boundaries can change without writes. */
function isCurrent(
  summary: PortfolioAnalyticsAggregateSummary,
  now = new Date(),
) {
  if (
    summary.status !== PORTFOLIO_ANALYTICS_AGGREGATE_STATUSES.fresh ||
    !summary.computedAt ||
    summary.computedAt > now ||
    summary.computedAt.getUTCFullYear() !== now.getUTCFullYear()
  )
    return false;
  const validUntil = summary.taxTrackingSummary?.validUntil;
  return validUntil
    ? now < new Date(validUntil)
    : summary.computedAt.toISOString().slice(0, 10) ===
        now.toISOString().slice(0, 10);
}

type DecimalLike = {
  toString(): string;
};

type PortfolioAnalyticsAggregateRecord = {
  annualPerformance: unknown;
  assetAllocation: unknown;
  cashBalance: DecimalLike;
  computedAt: Date | null;
  feesTotal: DecimalLike;
  id: string;
  incomeTotal: DecimalLike;
  lastError: string | null;
  latestCashBalance: DecimalLike | null;
  latestPositionValue: DecimalLike | null;
  latestTotalValue: DecimalLike | null;
  latestValuedAt: Date | null;
  netCashContributions: DecimalLike;
  profileId: string;
  realizedGainLossAmount?: DecimalLike | null;
  realizedGainLossCostBasis?: DecimalLike | null;
  realizedGainLossDirectFees?: DecimalLike | null;
  realizedGainLossExcludedCount?: number | null;
  realizedGainLossSalesProceeds?: DecimalLike | null;
  realizedGainLossTransactionCount?: number | null;
  staleReason: string | null;
  status: PortfolioAnalyticsAggregateStatus;
  taxTrackingSummary: unknown;
  unrealizedGainLossAmount: DecimalLike | null;
  unrealizedGainLossRate: DecimalLike | null;
  unrealizedGainTaxTrackingSummary: unknown;
  version: number;
};

type PortfolioAccountAnalyticsAggregateRecord =
  PortfolioAnalyticsAggregateRecord & {
    portfolioAccountId: string;
  };
