/**
 * @fileoverview Runtime orchestration for owner-triggered portfolio analytics
 * aggregate rebuilds.
 */

import 'server-only';

import { writeServerLog } from '@/lib/observability/server-logger';
import {
  findPrismaPortfolioAccountByIdForProfile,
  listPrismaActivePortfolioAccountsByProfileId,
} from './portfolio-account-repository';
import {
  findPrismaPortfolioAnalyticsAggregateProfileTaxSettings,
  listPrismaActivePortfolioAccountAnalyticsAggregateCoverage,
  listPrismaPortfolioAnalyticsAggregateProfileIds,
  markPrismaPortfolioAccountAnalyticsAggregateFailed,
  markPrismaPortfolioProfileAnalyticsAggregateFailed,
  upsertFreshPrismaPortfolioAccountAnalyticsAggregate,
  upsertFreshPrismaPortfolioProfileAnalyticsAggregate,
} from './portfolio-analytics-aggregate-repository';
import {
  calculatePortfolioAccountAnalyticsAggregate,
  calculatePortfolioProfileAnalyticsAggregate,
} from './portfolio-analytics-aggregate-service';
import {
  PORTFOLIO_ANALYTICS_TIMELINE_GRANULARITIES,
  PORTFOLIO_ANALYTICS_TIMELINE_KINDS,
} from './portfolio-analytics-aggregate-constants';
import {
  listUsablePrismaPortfolioAccountTimelineAggregatesByProfile,
  replaceFreshPrismaPortfolioAccountTimelineAggregate,
  replaceFreshPrismaPortfolioProfileTimelineAggregate,
} from './portfolio-analytics-timeline-aggregate-repository';
import {
  createInvestmentValueTimelineAggregatePoints,
  createAccountWealthTimelineAggregatePoints,
  createProfileWealthTimelineAggregatePoints,
  deserializeAccountWealthTimelineAggregatePoints,
  type SerializedPortfolioAccountValuationTimelinePoint,
} from './portfolio-analytics-timeline-aggregate-service';
import type { PortfolioAccountAnalyticsAggregateCalculation } from './portfolio-analytics-aggregate-types';
import {
  calculatePortfolioMaterializedAnnualPerformance,
  type PortfolioMaterializedAnnualPerformance,
} from './portfolio-annual-performance';
import { calculatePortfolioInvestmentValueTimeline } from './portfolio-performance';
import {
  calculatePortfolioAccountValuationTimeline,
  calculatePortfolioWealthValuationTimeline,
} from './portfolio-valuations';
import { listPrismaPortfolioPositionsByAccountIdForProfile } from './portfolio-position-repository';
import { listPrismaPortfolioCalculationTransactionsByAccountIdForProfile } from './portfolio-transaction-repository';
import { listPrismaPortfolioCalculationValuationSnapshotsByAccountIdForProfile } from './portfolio-valuation-repository';
import { listPrismaPortfolioTaxLotsByAccountIdForProfile } from './tax/lots/portfolio-tax-lot-repository';

export const PORTFOLIO_ANALYTICS_REBUILD_REASONS = {
  ownerAdmin: 'owner-admin',
  mutation: 'mutation',
} as const;

export type PortfolioAnalyticsRebuildReason =
  (typeof PORTFOLIO_ANALYTICS_REBUILD_REASONS)[keyof typeof PORTFOLIO_ANALYTICS_REBUILD_REASONS];

export type PortfolioAnalyticsRebuildAccountResult =
  | {
      accountId: string;
      aggregate: PortfolioAccountAnalyticsAggregateCalculation;
      ok: true;
      status: 'FRESH';
    }
  | {
      accountId: string;
      error: string;
      ok: false;
      status: 'FAILED' | 'NOT_FOUND';
    };

export type PortfolioAnalyticsRebuildProfileResult =
  | {
      accountsFailed: number;
      accountsRebuilt: number;
      ok: true;
      profileId: string;
      status: 'FRESH';
    }
  | {
      accountsFailed: number;
      accountsRebuilt: number;
      error: string;
      ok: false;
      profileId: string;
      status: 'FAILED' | 'NOT_FOUND';
    };

export type PortfolioAnalyticsRebuildAllResult = {
  failedProfiles: number;
  ok: boolean;
  profilesProcessed: number;
  profilesRebuilt: number;
  results: PortfolioAnalyticsRebuildProfileResult[];
};

export type PortfolioAnalyticsTouchedRecomputeResult = {
  accountsFailed: number;
  accountsTouched: number;
  ok: boolean;
  profileStatus: 'FAILED' | 'FRESH';
};

/**
 * Recomputes analytics after a successful portfolio mutation without making
 * the business mutation depend on analytics success.
 *
 * @param input Profile scope, touched account ids, and reason used in safe
 * logs.
 * @returns Recompute outcome for tests and future diagnostics.
 */
export async function recomputePortfolioAnalyticsForTouchedAccounts(input: {
  accountIds: readonly string[];
  profileId: string;
  reason: PortfolioAnalyticsRebuildReason;
}): Promise<PortfolioAnalyticsTouchedRecomputeResult> {
  const touchedAccountIds = [
    ...new Set(input.accountIds.map((accountId) => accountId.trim())),
  ].filter(Boolean);
  const accountResults: PortfolioAnalyticsRebuildAccountResult[] = [];

  for (const accountId of touchedAccountIds) {
    try {
      accountResults.push(
        await rebuildPortfolioAccountAnalyticsAggregate({
          accountId,
          profileId: input.profileId,
          reason: input.reason,
        }),
      );
    } catch (error) {
      const message = getPortfolioAnalyticsRebuildErrorMessage(error);

      await markAccountAnalyticsAggregateFailedSafely({
        accountId,
        error: message,
        profileId: input.profileId,
      });
      writePortfolioAnalyticsRebuildLog({
        accountCount: 1,
        event: 'portfolio_analytics.recompute.touched_account_failed',
        profileCount: 1,
        reason: input.reason,
        status: 'failed',
      });
      accountResults.push({
        accountId,
        error: message,
        ok: false,
        status: 'FAILED',
      });
    }
  }

  const failedAccounts = accountResults.filter(
    (result) => !result.ok && result.status !== 'NOT_FOUND',
  );

  if (failedAccounts.length > 0) {
    await markProfileAnalyticsAggregateFailedSafely({
      error: 'At least one touched account aggregate recompute failed.',
      profileId: input.profileId,
    });

    return {
      accountsFailed: failedAccounts.length,
      accountsTouched: touchedAccountIds.length,
      ok: false,
      profileStatus: 'FAILED',
    };
  }

  try {
    const coverage =
      await listPrismaActivePortfolioAccountAnalyticsAggregateCoverage({
        profileId: input.profileId,
      });

    if (coverage.activeAccountIds.length !== coverage.aggregates.length) {
      await markProfileAnalyticsAggregateFailedSafely({
        error: 'At least one active account aggregate is missing or stale.',
        profileId: input.profileId,
      });

      writePortfolioAnalyticsRebuildLog({
        accountCount: touchedAccountIds.length,
        event: 'portfolio_analytics.recompute.touched_missing_coverage',
        profileCount: 1,
        reason: input.reason,
        status: 'failed',
      });

      return {
        accountsFailed: 0,
        accountsTouched: touchedAccountIds.length,
        ok: false,
        profileStatus: 'FAILED',
      };
    }

    const profileTimeline =
      await replaceFreshPortfolioProfileTimelineAggregates(input.profileId);
    const profileAggregate = calculatePortfolioProfileAnalyticsAggregate({
      accountAggregates: coverage.aggregates,
      annualPerformance: await calculateProfileMaterializedAnnualPerformance({
        profileId: input.profileId,
        wealthTimeline: profileTimeline.wealthTimeline,
      }),
    });

    await upsertFreshPrismaPortfolioProfileAnalyticsAggregate({
      computedAt: new Date(),
      data: profileAggregate,
      profileId: input.profileId,
    });

    writePortfolioAnalyticsRebuildLog({
      accountCount: touchedAccountIds.length,
      event: 'portfolio_analytics.recompute.touched_fresh',
      profileCount: 1,
      reason: input.reason,
      status: 'success',
    });

    return {
      accountsFailed: 0,
      accountsTouched: touchedAccountIds.length,
      ok: true,
      profileStatus: 'FRESH',
    };
  } catch (error) {
    await markProfileAnalyticsAggregateFailedSafely({
      error: getPortfolioAnalyticsRebuildErrorMessage(error),
      profileId: input.profileId,
    });

    writePortfolioAnalyticsRebuildLog({
      accountCount: touchedAccountIds.length,
      event: 'portfolio_analytics.recompute.touched_failed',
      profileCount: 1,
      reason: input.reason,
      status: 'failed',
    });

    return {
      accountsFailed: 0,
      accountsTouched: touchedAccountIds.length,
      ok: false,
      profileStatus: 'FAILED',
    };
  }
}

/**
 * Rebuilds and persists analytics aggregates for one active account, scoped by
 * profile ownership.
 *
 * @param input Profile/account scope plus the triggering reason.
 * @returns Fresh aggregate data, not found, or failed status.
 */
export async function rebuildPortfolioAccountAnalyticsAggregate(input: {
  accountId: string;
  profileId: string;
  reason: PortfolioAnalyticsRebuildReason;
}): Promise<PortfolioAnalyticsRebuildAccountResult> {
  const profileTaxSettings =
    await findPrismaPortfolioAnalyticsAggregateProfileTaxSettings(
      input.profileId,
    );

  if (!profileTaxSettings) {
    return {
      accountId: input.accountId,
      error: 'Profile is not available.',
      ok: false,
      status: 'NOT_FOUND',
    };
  }

  const account = await findPrismaPortfolioAccountByIdForProfile(
    input.profileId,
    input.accountId,
  );

  if (!account) {
    return {
      accountId: input.accountId,
      error: 'Account is not available.',
      ok: false,
      status: 'NOT_FOUND',
    };
  }

  try {
    const [positions, transactions, valuationSnapshots, taxLots] =
      await Promise.all([
        listPrismaPortfolioPositionsByAccountIdForProfile(
          input.profileId,
          input.accountId,
        ),
        listPrismaPortfolioCalculationTransactionsByAccountIdForProfile(
          input.profileId,
          input.accountId,
        ),
        listPrismaPortfolioCalculationValuationSnapshotsByAccountIdForProfile(
          input.profileId,
          input.accountId,
        ),
        listPrismaPortfolioTaxLotsByAccountIdForProfile({
          accountId: input.accountId,
          profileId: input.profileId,
        }),
      ]);
    const aggregate = calculatePortfolioAccountAnalyticsAggregate({
      account,
      estimatedAt: new Date(),
      positions,
      profileTaxSettings,
      taxLots,
      transactions,
      valuationSnapshots,
    });
    const persisted = await upsertFreshPrismaPortfolioAccountAnalyticsAggregate(
      {
        computedAt: new Date(),
        data: aggregate,
        portfolioAccountId: input.accountId,
        profileId: input.profileId,
      },
    );

    await replaceFreshPortfolioAccountTimelineAggregates({
      account,
      positions,
      profileId: input.profileId,
      transactions,
      valuationSnapshots,
    });

    if (!persisted) {
      return {
        accountId: input.accountId,
        error: 'Account is not available.',
        ok: false,
        status: 'NOT_FOUND',
      };
    }

    writePortfolioAnalyticsRebuildLog({
      accountCount: 1,
      event: 'portfolio_analytics.rebuild.account_fresh',
      profileCount: 1,
      reason: input.reason,
      status: 'success',
    });

    return {
      accountId: input.accountId,
      aggregate,
      ok: true,
      status: 'FRESH',
    };
  } catch (error) {
    const message = getPortfolioAnalyticsRebuildErrorMessage(error);

    await markPrismaPortfolioAccountAnalyticsAggregateFailed({
      error: message,
      portfolioAccountId: input.accountId,
      profileId: input.profileId,
    });
    writePortfolioAnalyticsRebuildLog({
      accountCount: 1,
      event: 'portfolio_analytics.rebuild.account_failed',
      profileCount: 1,
      reason: input.reason,
      status: 'failed',
    });

    return {
      accountId: input.accountId,
      error: message,
      ok: false,
      status: 'FAILED',
    };
  }
}

/**
 * Rebuilds every active account aggregate for one profile, then persists the
 * profile aggregate from the freshly calculated account summaries.
 *
 * @param input Profile scope plus the triggering reason.
 * @returns Profile rebuild status with account counts for admin display.
 */
export async function rebuildPortfolioProfileAnalyticsAggregate(input: {
  profileId: string;
  reason: PortfolioAnalyticsRebuildReason;
}): Promise<PortfolioAnalyticsRebuildProfileResult> {
  const profileTaxSettings =
    await findPrismaPortfolioAnalyticsAggregateProfileTaxSettings(
      input.profileId,
    );

  if (!profileTaxSettings) {
    return {
      accountsFailed: 0,
      accountsRebuilt: 0,
      error: 'Profile is not available.',
      ok: false,
      profileId: input.profileId,
      status: 'NOT_FOUND',
    };
  }

  const accounts = await listPrismaActivePortfolioAccountsByProfileId(
    input.profileId,
  );
  const accountResults: PortfolioAnalyticsRebuildAccountResult[] = [];

  for (const account of accounts) {
    accountResults.push(
      await rebuildPortfolioAccountAnalyticsAggregate({
        accountId: account.id,
        profileId: input.profileId,
        reason: input.reason,
      }),
    );
  }

  const freshAccountAggregates = accountResults.flatMap((result) =>
    result.ok ? [result.aggregate] : [],
  );
  const failedAccounts = accountResults.filter((result) => !result.ok);

  if (failedAccounts.length > 0) {
    const message = 'At least one account aggregate rebuild failed.';

    await markPrismaPortfolioProfileAnalyticsAggregateFailed({
      error: message,
      profileId: input.profileId,
    });

    return {
      accountsFailed: failedAccounts.length,
      accountsRebuilt: freshAccountAggregates.length,
      error: message,
      ok: false,
      profileId: input.profileId,
      status: 'FAILED',
    };
  }

  try {
    const profileTimeline =
      await replaceFreshPortfolioProfileTimelineAggregates(input.profileId);
    const profileAggregate = calculatePortfolioProfileAnalyticsAggregate({
      accountAggregates: freshAccountAggregates,
      annualPerformance: await calculateProfileMaterializedAnnualPerformance({
        profileId: input.profileId,
        wealthTimeline: profileTimeline.wealthTimeline,
      }),
    });

    await upsertFreshPrismaPortfolioProfileAnalyticsAggregate({
      computedAt: new Date(),
      data: profileAggregate,
      profileId: input.profileId,
    });

    writePortfolioAnalyticsRebuildLog({
      accountCount: freshAccountAggregates.length,
      event: 'portfolio_analytics.rebuild.profile_fresh',
      profileCount: 1,
      reason: input.reason,
      status: 'success',
    });

    return {
      accountsFailed: 0,
      accountsRebuilt: freshAccountAggregates.length,
      ok: true,
      profileId: input.profileId,
      status: 'FRESH',
    };
  } catch (error) {
    const message = getPortfolioAnalyticsRebuildErrorMessage(error);

    await markPrismaPortfolioProfileAnalyticsAggregateFailed({
      error: message,
      profileId: input.profileId,
    });

    return {
      accountsFailed: 0,
      accountsRebuilt: freshAccountAggregates.length,
      error: message,
      ok: false,
      profileId: input.profileId,
      status: 'FAILED',
    };
  }
}

/**
 * Rebuilds analytics aggregates for every profile that owns portfolio accounts.
 * Profiles are processed sequentially so the owner action does not create
 * unbounded database concurrency.
 *
 * @param input Triggering reason.
 * @returns Global rebuild counts and per-profile statuses.
 */
export async function rebuildAllPortfolioAnalyticsAggregates(input: {
  reason: PortfolioAnalyticsRebuildReason;
}): Promise<PortfolioAnalyticsRebuildAllResult> {
  const profileIds = await listPrismaPortfolioAnalyticsAggregateProfileIds();
  const results: PortfolioAnalyticsRebuildProfileResult[] = [];

  for (const profileId of profileIds) {
    results.push(
      await rebuildPortfolioProfileAnalyticsAggregate({
        profileId,
        reason: input.reason,
      }),
    );
  }

  const failedProfiles = results.filter((result) => !result.ok).length;

  writePortfolioAnalyticsRebuildLog({
    accountCount: results.reduce(
      (sum, result) => sum + result.accountsRebuilt,
      0,
    ),
    event: 'portfolio_analytics.rebuild.all_complete',
    profileCount: results.length,
    reason: input.reason,
    status: failedProfiles === 0 ? 'success' : 'failed',
  });

  return {
    failedProfiles,
    ok: failedProfiles === 0,
    profilesProcessed: results.length,
    profilesRebuilt: results.length - failedProfiles,
    results,
  };
}

function getPortfolioAnalyticsRebuildErrorMessage(error: unknown) {
  if (error instanceof Error) {
    return `Portfolio analytics rebuild failed: ${error.name}`;
  }

  return 'Portfolio analytics rebuild failed.';
}

async function replaceFreshPortfolioAccountTimelineAggregates(input: {
  account: Awaited<ReturnType<typeof findPrismaPortfolioAccountByIdForProfile>>;
  positions: Awaited<
    ReturnType<typeof listPrismaPortfolioPositionsByAccountIdForProfile>
  >;
  profileId: string;
  transactions: Awaited<
    ReturnType<
      typeof listPrismaPortfolioCalculationTransactionsByAccountIdForProfile
    >
  >;
  valuationSnapshots: Awaited<
    ReturnType<
      typeof listPrismaPortfolioCalculationValuationSnapshotsByAccountIdForProfile
    >
  >;
}) {
  if (!input.account) {
    return;
  }

  const activePositions = input.positions.filter(
    (position) => !position.isArchived,
  );
  const accountValuationTimeline = calculatePortfolioAccountValuationTimeline(
    input.transactions,
    input.valuationSnapshots,
    activePositions,
    input.account.kind,
  );
  const investmentValueTimeline = calculatePortfolioInvestmentValueTimeline(
    [
      {
        accountKind: input.account.kind,
        positions: activePositions,
        transactions: input.transactions,
        valuationSnapshots: input.valuationSnapshots,
      },
    ],
    { maxTimelinePoints: 80 },
  );
  const computedAt = new Date();

  await Promise.all([
    replaceFreshPrismaPortfolioAccountTimelineAggregate({
      computedAt,
      granularity: PORTFOLIO_ANALYTICS_TIMELINE_GRANULARITIES.daily,
      kind: PORTFOLIO_ANALYTICS_TIMELINE_KINDS.wealth,
      points: createAccountWealthTimelineAggregatePoints(
        accountValuationTimeline,
      ),
      portfolioAccountId: input.account.id,
      profileId: input.profileId,
    }),
    replaceFreshPrismaPortfolioAccountTimelineAggregate({
      computedAt,
      granularity: PORTFOLIO_ANALYTICS_TIMELINE_GRANULARITIES.daily,
      kind: PORTFOLIO_ANALYTICS_TIMELINE_KINDS.investmentValue,
      points: createInvestmentValueTimelineAggregatePoints(
        investmentValueTimeline,
      ),
      portfolioAccountId: input.account.id,
      profileId: input.profileId,
    }),
  ]);
}

async function replaceFreshPortfolioProfileTimelineAggregates(
  profileId: string,
): Promise<{
  wealthTimeline: ReturnType<typeof calculatePortfolioWealthValuationTimeline>;
}> {
  const [accounts, wealthRows] = await Promise.all([
    listPrismaActivePortfolioAccountsByProfileId(profileId),
    listUsablePrismaPortfolioAccountTimelineAggregatesByProfile<SerializedPortfolioAccountValuationTimelinePoint>(
      {
        granularity: PORTFOLIO_ANALYTICS_TIMELINE_GRANULARITIES.daily,
        kind: PORTFOLIO_ANALYTICS_TIMELINE_KINDS.wealth,
        profileId,
      },
    ),
  ]);
  const accountsById = new Map(
    accounts.map((account) => [account.id, account]),
  );
  const wealthRowsByAccountId = groupTimelineRowsByAccountId(wealthRows);
  const profileWealthTimeline = calculatePortfolioWealthValuationTimeline(
    Array.from(wealthRowsByAccountId.entries()).flatMap(
      ([accountId, accountRows]) => {
        const account = accountsById.get(accountId);

        if (!account) {
          return [];
        }

        return [
          {
            accountId: account.id,
            accountKind: account.kind,
            accountName: account.name,
            timeline: deserializeAccountWealthTimelineAggregatePoints(
              accountRows.map((row) => row.value),
            ),
          },
        ];
      },
    ),
  );
  const profileInvestmentValueTimeline =
    calculatePortfolioInvestmentValueTimeline(
      await loadProfileInvestmentValueTimelineInputs({
        accounts,
        profileId,
      }),
      { maxTimelinePoints: 80 },
    );
  const computedAt = new Date();

  await Promise.all([
    replaceFreshPrismaPortfolioProfileTimelineAggregate({
      computedAt,
      granularity: PORTFOLIO_ANALYTICS_TIMELINE_GRANULARITIES.daily,
      kind: PORTFOLIO_ANALYTICS_TIMELINE_KINDS.wealth,
      points: createProfileWealthTimelineAggregatePoints(profileWealthTimeline),
      profileId,
    }),
    replaceFreshPrismaPortfolioProfileTimelineAggregate({
      computedAt,
      granularity: PORTFOLIO_ANALYTICS_TIMELINE_GRANULARITIES.daily,
      kind: PORTFOLIO_ANALYTICS_TIMELINE_KINDS.investmentValue,
      points: createInvestmentValueTimelineAggregatePoints(
        profileInvestmentValueTimeline,
      ),
      profileId,
    }),
  ]);

  return {
    wealthTimeline: profileWealthTimeline,
  };
}

async function loadProfileInvestmentValueTimelineInputs({
  accounts,
  profileId,
}: {
  accounts: Awaited<
    ReturnType<typeof listPrismaActivePortfolioAccountsByProfileId>
  >;
  profileId: string;
}) {
  return Promise.all(
    accounts.map(async (account) => {
      const [positions, transactions, valuationSnapshots] = await Promise.all([
        listPrismaPortfolioPositionsByAccountIdForProfile(
          profileId,
          account.id,
        ),
        listPrismaPortfolioCalculationTransactionsByAccountIdForProfile(
          profileId,
          account.id,
        ),
        listPrismaPortfolioCalculationValuationSnapshotsByAccountIdForProfile(
          profileId,
          account.id,
        ),
      ]);
      const activePositions = positions.filter(
        (position) => !position.isArchived,
      );
      const activePositionIds = new Set(
        activePositions.map((position) => position.id),
      );

      return {
        accountKind: account.kind,
        accountName: account.name,
        positions: activePositions,
        transactions,
        valuationSnapshots: valuationSnapshots.filter((snapshot) =>
          activePositionIds.has(snapshot.portfolioPositionId),
        ),
      };
    }),
  );
}

async function calculateProfileMaterializedAnnualPerformance(input: {
  profileId: string;
  wealthTimeline: ReturnType<typeof calculatePortfolioWealthValuationTimeline>;
}): Promise<PortfolioMaterializedAnnualPerformance> {
  const accounts = await listPrismaActivePortfolioAccountsByProfileId(
    input.profileId,
  );
  const accountTransactions = await Promise.all(
    accounts.map((account) =>
      listPrismaPortfolioCalculationTransactionsByAccountIdForProfile(
        input.profileId,
        account.id,
      ),
    ),
  );

  return calculatePortfolioMaterializedAnnualPerformance(
    input.wealthTimeline,
    accountTransactions.flat(),
    { scope: 'portfolio' },
  );
}

function groupTimelineRowsByAccountId<TValue>(
  rows: ReadonlyArray<{
    portfolioAccountId: string;
    value: TValue;
  }>,
) {
  return rows.reduce<Map<string, Array<{ value: TValue }>>>((groups, row) => {
    const accountRows = groups.get(row.portfolioAccountId) ?? [];
    accountRows.push({ value: row.value });
    groups.set(row.portfolioAccountId, accountRows);
    return groups;
  }, new Map<string, Array<{ value: TValue }>>());
}

async function markAccountAnalyticsAggregateFailedSafely(input: {
  accountId: string;
  error: string;
  profileId: string;
}) {
  try {
    await markPrismaPortfolioAccountAnalyticsAggregateFailed({
      error: input.error,
      portfolioAccountId: input.accountId,
      profileId: input.profileId,
    });
  } catch {
    writePortfolioAnalyticsRebuildLog({
      accountCount: 1,
      event: 'portfolio_analytics.recompute.account_failed_mark_failed',
      profileCount: 1,
      reason: PORTFOLIO_ANALYTICS_REBUILD_REASONS.mutation,
      status: 'failed',
    });
  }
}

async function markProfileAnalyticsAggregateFailedSafely(input: {
  error: string;
  profileId: string;
}) {
  try {
    await markPrismaPortfolioProfileAnalyticsAggregateFailed(input);
  } catch {
    writePortfolioAnalyticsRebuildLog({
      accountCount: 0,
      event: 'portfolio_analytics.recompute.profile_failed_mark_failed',
      profileCount: 1,
      reason: PORTFOLIO_ANALYTICS_REBUILD_REASONS.mutation,
      status: 'failed',
    });
  }
}

function writePortfolioAnalyticsRebuildLog(input: {
  accountCount: number;
  event: string;
  profileCount: number;
  reason: PortfolioAnalyticsRebuildReason;
  status: 'failed' | 'success';
}) {
  writeServerLog({
    event: input.event,
    fields: {
      accountCount: input.accountCount,
      profileCount: input.profileCount,
      reason: input.reason,
      status: input.status,
    },
    level: input.status === 'success' ? 'info' : 'warn',
  });
}
