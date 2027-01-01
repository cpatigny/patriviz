/**
 * @fileoverview Runtime orchestration for owner-triggered portfolio analytics
 * aggregate rebuilds.
 */

import 'server-only';
import { beginAnalyticsRebuild } from './portfolio-analytics-publication-repository';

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
  calculatePortfolioInvestmentValueTimelineFromAccountTimelines,
  createInvestmentValueTimelineAggregatePoints,
  createAccountWealthTimelineAggregatePoints,
  createProfileWealthTimelineAggregatePoints,
  deserializeAccountWealthTimelineAggregatePoints,
  deserializeInvestmentValueTimelineAggregatePoints,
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
import { listPrismaPortfolioCorporateActionsByAccountIdForProfile } from './portfolio-corporate-action-repository';
import { listPrismaPortfolioCalculationTransactionsByAccountIdForProfile } from './portfolio-transaction-repository';
import { listPrismaPortfolioCalculationValuationSnapshotsByAccountIdForProfile } from './portfolio-valuation-repository';
import { listPrismaPortfolioTaxLotsByAccountIdForProfile } from './tax/lots/portfolio-tax-lot-repository';

export const PORTFOLIO_ANALYTICS_REBUILD_REASONS = {
  ownerAdmin: 'owner-admin',
  mutation: 'mutation',
  profileTaxSettings: 'profile-tax-settings',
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

export type PortfolioAnalyticsProfileTaxSettingsRecomputeResult = {
  accountsFailed: number;
  accountsRebuilt: number;
  ok: boolean;
  profileId: string;
  profileStatus: 'FAILED' | 'FRESH' | 'NOT_FOUND';
};

type ActivePortfolioAccount = Awaited<
  ReturnType<typeof listPrismaActivePortfolioAccountsByProfileId>
>[number];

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
  let generation: string | null;
  try {
    generation = await beginAnalyticsRebuild({ profileId: input.profileId });
  } catch {
    generation = null;
  }
  if (!generation) {
    writePortfolioAnalyticsRebuildLog({
      accountCount: touchedAccountIds.length,
      event: 'portfolio_analytics.recompute.claim_failed',
      profileCount: 1,
      reason: input.reason,
      status: 'failed',
    });
    return {
      accountsFailed: touchedAccountIds.length,
      accountsTouched: touchedAccountIds.length,
      ok: false,
      profileStatus: 'FAILED',
    };
  }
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
      generation,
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
    let coverage =
      await listPrismaActivePortfolioAccountAnalyticsAggregateCoverage({
        profileId: input.profileId,
      });

    // Refresh expired account summaries on the next write, never during a GET.
    if (coverage.expiredAccountIds?.length) {
      for (const accountId of coverage.expiredAccountIds) {
        await rebuildPortfolioAccountAnalyticsAggregate({
          accountId,
          profileId: input.profileId,
          reason: input.reason,
        });
      }
      coverage =
        await listPrismaActivePortfolioAccountAnalyticsAggregateCoverage({
          profileId: input.profileId,
        });
    }
    if (coverage.activeAccountIds.length !== coverage.aggregates.length) {
      await markProfileAnalyticsAggregateFailedSafely({
        generation,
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
      await replaceFreshPortfolioProfileTimelineAggregates({
        generation,
        accountAggregates: coverage.aggregates,
        profileId: input.profileId,
      });
    const profileAggregate = calculatePortfolioProfileAnalyticsAggregate({
      accountAggregates: coverage.aggregates,
      annualPerformance: await calculateProfileMaterializedAnnualPerformance({
        profileId: input.profileId,
        wealthTimeline: profileTimeline.wealthTimeline,
      }),
    });

    await upsertFreshPrismaPortfolioProfileAnalyticsAggregate({
      generation,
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
      generation,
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
 * Recomputes all active account and profile aggregates after profile-level tax
 * settings change because those settings are embedded in materialized tax
 * summaries.
 *
 * @param input Profile scope whose tax settings were just updated.
 * @returns Recompute outcome for server actions and tests.
 */
export async function recomputePortfolioAnalyticsForProfileTaxSettingsChange(input: {
  profileId: string;
}): Promise<PortfolioAnalyticsProfileTaxSettingsRecomputeResult> {
  const result = await rebuildPortfolioProfileAnalyticsAggregate({
    profileId: input.profileId,
    reason: PORTFOLIO_ANALYTICS_REBUILD_REASONS.profileTaxSettings,
  });

  return {
    accountsFailed: result.accountsFailed,
    accountsRebuilt: result.accountsRebuilt,
    ok: result.ok,
    profileId: input.profileId,
    profileStatus:
      result.status === 'NOT_FOUND'
        ? 'NOT_FOUND'
        : result.ok
          ? 'FRESH'
          : 'FAILED',
  };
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
  const generation = await beginAnalyticsRebuild({
    profileId: input.profileId,
    portfolioAccountId: input.accountId,
  });
  if (!generation)
    return {
      accountId: input.accountId,
      error: 'Account is not available.',
      ok: false,
      status: 'NOT_FOUND',
    };
  try {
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

    const [
      positions,
      transactions,
      valuationSnapshots,
      taxLots,
      corporateActions,
    ] = await Promise.all([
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
      listPrismaPortfolioCorporateActionsByAccountIdForProfile(
        input.profileId,
        input.accountId,
      ),
    ]);
    const activePositions = positions.filter(
      (position) => !position.isArchived,
    );
    const accountValuationTimeline = calculatePortfolioAccountValuationTimeline(
      transactions,
      valuationSnapshots,
      activePositions,
      account.kind,
      { corporateActions },
    );
    const aggregate = calculatePortfolioAccountAnalyticsAggregate({
      account,
      corporateActions,
      estimatedAt: new Date(),
      positions,
      profileTaxSettings,
      taxLots,
      transactions,
      valuationTimeline: accountValuationTimeline,
      valuationSnapshots,
    });
    await replaceFreshPortfolioAccountTimelineAggregates({
      generation,
      account,
      accountValuationTimeline,
      corporateActions,
      positions,
      profileId: input.profileId,
      transactions,
      valuationSnapshots,
    });
    const persisted = await upsertFreshPrismaPortfolioAccountAnalyticsAggregate(
      {
        computedAt: new Date(),
        generation,
        data: aggregate,
        portfolioAccountId: input.accountId,
        profileId: input.profileId,
      },
    );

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

    await markAccountAnalyticsAggregateFailedSafely({
      generation,
      error: message,
      accountId: input.accountId,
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
  const generation = await beginAnalyticsRebuild({
    profileId: input.profileId,
  });
  if (!generation) {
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

    await markProfileAnalyticsAggregateFailedSafely({
      generation,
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
      await replaceFreshPortfolioProfileTimelineAggregates({
        generation,
        accountAggregates: freshAccountAggregates,
        profileId: input.profileId,
      });
    const profileAggregate = calculatePortfolioProfileAnalyticsAggregate({
      accountAggregates: freshAccountAggregates,
      annualPerformance: await calculateProfileMaterializedAnnualPerformance({
        profileId: input.profileId,
        wealthTimeline: profileTimeline.wealthTimeline,
      }),
    });

    await upsertFreshPrismaPortfolioProfileAnalyticsAggregate({
      generation,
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

    await markProfileAnalyticsAggregateFailedSafely({
      generation,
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
  generation: string;
  corporateActions: Awaited<
    ReturnType<typeof listPrismaPortfolioCorporateActionsByAccountIdForProfile>
  >;
  account: Awaited<ReturnType<typeof findPrismaPortfolioAccountByIdForProfile>>;
  accountValuationTimeline: ReturnType<
    typeof calculatePortfolioAccountValuationTimeline
  >;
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
  const investmentValueTimeline = calculatePortfolioInvestmentValueTimeline(
    [
      {
        accountKind: input.account.kind,
        positions: activePositions,
        corporateActions: input.corporateActions,
        transactions: input.transactions,
        valuationSnapshots: input.valuationSnapshots,
      },
    ],
    { maxTimelinePoints: 80 },
  );
  const computedAt = new Date();

  await Promise.all([
    replaceFreshPrismaPortfolioAccountTimelineAggregate({
      generation: input.generation,
      computedAt,
      granularity: PORTFOLIO_ANALYTICS_TIMELINE_GRANULARITIES.daily,
      kind: PORTFOLIO_ANALYTICS_TIMELINE_KINDS.wealth,
      points: createAccountWealthTimelineAggregatePoints(
        input.accountValuationTimeline,
      ),
      portfolioAccountId: input.account.id,
      profileId: input.profileId,
    }),
    replaceFreshPrismaPortfolioAccountTimelineAggregate({
      generation: input.generation,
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

async function replaceFreshPortfolioProfileTimelineAggregates(input: {
  generation: string;
  accountAggregates: readonly PortfolioAccountAnalyticsAggregateCalculation[];
  profileId: string;
}): Promise<{
  wealthTimeline: ReturnType<typeof calculatePortfolioWealthValuationTimeline>;
}> {
  const [accounts, wealthRows, investmentRows] = await Promise.all([
    listPrismaActivePortfolioAccountsByProfileId(input.profileId),
    listUsablePrismaPortfolioAccountTimelineAggregatesByProfile({
      granularity: PORTFOLIO_ANALYTICS_TIMELINE_GRANULARITIES.daily,
      kind: PORTFOLIO_ANALYTICS_TIMELINE_KINDS.wealth,
      profileId: input.profileId,
    }),
    listUsablePrismaPortfolioAccountTimelineAggregatesByProfile({
      granularity: PORTFOLIO_ANALYTICS_TIMELINE_GRANULARITIES.daily,
      kind: PORTFOLIO_ANALYTICS_TIMELINE_KINDS.investmentValue,
      profileId: input.profileId,
    }),
  ]);
  const accountsById = new Map(
    accounts.map((account) => [account.id, account]),
  );
  const wealthRowsByAccountId = groupTimelineRowsByAccountId(wealthRows);
  const missingWealthTimelineAccounts = listAccountsMissingTimelineRows({
    accountAggregates: input.accountAggregates,
    accounts,
    timelineRows: wealthRows,
  });
  const investmentRowsByAccountId =
    groupTimelineRowsByAccountId(investmentRows);
  const missingInvestmentTimelineAccounts = listAccountsMissingTimelineRows({
    accountAggregates: input.accountAggregates,
    accounts,
    timelineRows: investmentRows,
  });
  const fallbackTimelineInputsByAccountId =
    await loadMissingAccountTimelineInputsByAccountId({
      accounts: [
        ...missingWealthTimelineAccounts,
        ...missingInvestmentTimelineAccounts,
      ],
      profileId: input.profileId,
    });
  const profileWealthTimeline = calculatePortfolioWealthValuationTimeline([
    ...Array.from(wealthRowsByAccountId.entries()).flatMap(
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
    ...missingWealthTimelineAccounts.map(
      (account) => fallbackTimelineInputsByAccountId.get(account.id)!.wealth,
    ),
  ]);
  const profileInvestmentValueTimeline =
    calculatePortfolioInvestmentValueTimelineFromAccountTimelines([
      ...Array.from(investmentRowsByAccountId.values()).map((accountRows) => ({
        timeline: deserializeInvestmentValueTimelineAggregatePoints(
          accountRows.map((row) => row.value),
        ),
      })),
      ...missingInvestmentTimelineAccounts.map(
        (account) =>
          fallbackTimelineInputsByAccountId.get(account.id)!.investment,
      ),
    ]);
  const computedAt = new Date();

  await Promise.all([
    replaceFreshPrismaPortfolioProfileTimelineAggregate({
      generation: input.generation,
      computedAt,
      granularity: PORTFOLIO_ANALYTICS_TIMELINE_GRANULARITIES.daily,
      kind: PORTFOLIO_ANALYTICS_TIMELINE_KINDS.wealth,
      points: createProfileWealthTimelineAggregatePoints(profileWealthTimeline),
      profileId: input.profileId,
    }),
    replaceFreshPrismaPortfolioProfileTimelineAggregate({
      generation: input.generation,
      computedAt,
      granularity: PORTFOLIO_ANALYTICS_TIMELINE_GRANULARITIES.daily,
      kind: PORTFOLIO_ANALYTICS_TIMELINE_KINDS.investmentValue,
      points: createInvestmentValueTimelineAggregatePoints(
        profileInvestmentValueTimeline,
      ),
      profileId: input.profileId,
    }),
  ]);

  return {
    wealthTimeline: profileWealthTimeline,
  };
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

function listAccountsMissingTimelineRows(input: {
  accountAggregates: readonly PortfolioAccountAnalyticsAggregateCalculation[];
  accounts: Awaited<
    ReturnType<typeof listPrismaActivePortfolioAccountsByProfileId>
  >;
  timelineRows: ReadonlyArray<{ portfolioAccountId: string }>;
}) {
  const rowsByAccountId = new Set(
    input.timelineRows.map((row) => row.portfolioAccountId),
  );
  const aggregatesByAccountId = new Map(
    input.accountAggregates.map((aggregate) => [
      aggregate.portfolioAccountId,
      aggregate,
    ]),
  );
  return input.accounts.flatMap((account) => {
    const aggregate = aggregatesByAccountId.get(account.id);

    if (!aggregate?.latestTotalValue || rowsByAccountId.has(account.id)) {
      return [];
    }

    return [account];
  });
}

async function loadMissingAccountTimelineInputsByAccountId(input: {
  accounts: readonly ActivePortfolioAccount[];
  profileId: string;
}) {
  const uniqueAccounts = [
    ...new Map(input.accounts.map((account) => [account.id, account])).values(),
  ];
  const inputs = await Promise.all(
    uniqueAccounts.map((account) =>
      loadAccountTimelineInputsFromHistory({
        account,
        profileId: input.profileId,
      }),
    ),
  );

  return new Map(inputs.map((entry) => [entry.accountId, entry]));
}

async function loadAccountTimelineInputsFromHistory(input: {
  account: ActivePortfolioAccount;
  profileId: string;
}) {
  const [positions, transactions, valuationSnapshots, corporateActions] =
    await Promise.all([
      listPrismaPortfolioPositionsByAccountIdForProfile(
        input.profileId,
        input.account.id,
      ),
      listPrismaPortfolioCalculationTransactionsByAccountIdForProfile(
        input.profileId,
        input.account.id,
      ),
      listPrismaPortfolioCalculationValuationSnapshotsByAccountIdForProfile(
        input.profileId,
        input.account.id,
      ),
      listPrismaPortfolioCorporateActionsByAccountIdForProfile(
        input.profileId,
        input.account.id,
      ),
    ]);
  const activePositions = positions.filter((position) => !position.isArchived);
  const activePositionIds = new Set(
    activePositions.map((position) => position.id),
  );

  return {
    accountId: input.account.id,
    investment: {
      timeline: calculatePortfolioInvestmentValueTimeline(
        [
          {
            accountKind: input.account.kind,
            accountName: input.account.name,
            corporateActions,
            positions: activePositions,
            transactions,
            valuationSnapshots: valuationSnapshots.filter((snapshot) =>
              activePositionIds.has(snapshot.portfolioPositionId),
            ),
          },
        ],
        { maxTimelinePoints: 80 },
      ),
    },
    wealth: {
      accountId: input.account.id,
      accountKind: input.account.kind,
      accountName: input.account.name,
      timeline: calculatePortfolioAccountValuationTimeline(
        transactions,
        valuationSnapshots,
        activePositions,
        input.account.kind,
        { corporateActions },
      ),
    },
  };
}

async function markAccountAnalyticsAggregateFailedSafely(input: {
  generation: string;
  accountId: string;
  error: string;
  profileId: string;
}) {
  try {
    await markPrismaPortfolioAccountAnalyticsAggregateFailed({
      generation: input.generation,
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
  generation: string;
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
