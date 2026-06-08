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
import type { PortfolioAccountAnalyticsAggregateCalculation } from './portfolio-analytics-aggregate-types';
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

  const profileAggregate = calculatePortfolioProfileAnalyticsAggregate({
    accountAggregates: freshAccountAggregates,
  });

  try {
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
