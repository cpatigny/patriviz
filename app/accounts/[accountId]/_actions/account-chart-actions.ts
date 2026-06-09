'use server';

/**
 * @fileoverview Server actions for account-detail chart data loaded after the
 * initial account route response.
 */

import { requireCurrentProfile } from '@/lib/auth/profile-runtime';
import { CACHE_SCOPES } from '@/lib/cache/cache-keys';
import { CACHE_TTL_SECONDS } from '@/lib/cache/cache-policies';
import { readThroughCache } from '@/lib/cache/cache-runtime';
import {
  ACCOUNT_CACHE_NAMES,
  createAccountCacheParts,
} from '@/lib/cache/portfolio-cache';
import { captureServerError } from '@/lib/observability/server-error-tracking';
import { findPrismaPortfolioAccountByIdForProfileIncludingArchived } from '@/lib/portfolio/portfolio-account-repository';
import {
  PORTFOLIO_ANALYTICS_TIMELINE_GRANULARITIES,
  PORTFOLIO_ANALYTICS_TIMELINE_KINDS,
} from '@/lib/portfolio/portfolio-analytics-aggregate-constants';
import { findUsablePrismaPortfolioAccountAnalyticsAggregate } from '@/lib/portfolio/portfolio-analytics-aggregate-repository';
import { listUsablePrismaPortfolioAccountTimelineAggregate } from '@/lib/portfolio/portfolio-analytics-timeline-aggregate-repository';
import {
  deserializeAccountWealthTimelineAggregatePoints,
  deserializeInvestmentValueTimelineAggregatePoints,
  type SerializedPortfolioAccountValuationTimelinePoint,
  type SerializedPortfolioInvestmentValueTimelinePoint,
} from '@/lib/portfolio/portfolio-analytics-timeline-aggregate-service';
import { listPrismaPortfolioPositionsByAccountIdForProfile } from '@/lib/portfolio/portfolio-position-repository';
import { listPrismaPortfolioCalculationTransactionsByAccountIdForProfile } from '@/lib/portfolio/portfolio-transaction-repository';
import { listPrismaPortfolioCalculationValuationSnapshotsByAccountIdForProfile } from '@/lib/portfolio/portfolio-valuation-repository';
import { enforceCurrentProfileRateLimit } from '@/lib/rate-limit/actions';
import { RATE_LIMIT_POLICY_NAMES } from '@/lib/rate-limit/policies';
import type { PortfolioAccountValuationTimelinePoint } from '@/lib/types/portfolio';
import type { PortfolioInvestmentValueTimelinePoint } from '@/lib/portfolio/portfolio-performance';
import { z } from 'zod';

import {
  buildAccountDetailInvestmentValueTimeline,
  buildAccountDetailPerformanceData,
} from '../_services/account-detail-performance-data';

type AccountValuationChartCacheData = {
  accountValuationTimeline: PortfolioAccountValuationTimelinePoint[];
};
type AccountInvestmentValueChartCacheData = {
  investmentValueTimeline: PortfolioInvestmentValueTimelinePoint[];
};

const accountValuationChartCacheSchema =
  z.custom<AccountValuationChartCacheData>(isCacheObject);
const accountInvestmentValueChartCacheSchema =
  z.custom<AccountInvestmentValueChartCacheData>(isCacheObject);

export type AccountValuationChartDataActionResult =
  | {
      data: AccountValuationChartCacheData;
      status: 'success';
    }
  | {
      message: string;
      status: 'error';
    };

/**
 * Loads the account valuation timeline used by account-detail charts without
 * serializing it into the initial route HTML.
 *
 * @param accountId Account identifier from the authenticated account route.
 * @returns Chart timeline data, or a stable error state.
 */
export async function loadAccountValuationChartDataAction(
  accountId: string,
): Promise<AccountValuationChartDataActionResult> {
  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const rateLimit = await enforceCurrentProfileRateLimit({
    action: 'loadAccountValuationChartDataAction',
    currentProfile,
    policyName: RATE_LIMIT_POLICY_NAMES.readExpensive,
    scope: accountId,
  });

  if (!rateLimit.ok) {
    return {
      message: rateLimit.message,
      status: 'error',
    };
  }

  const account =
    await findPrismaPortfolioAccountByIdForProfileIncludingArchived(
      currentProfile.profile.id,
      accountId,
    );

  if (!account) {
    return {
      message: "Ce compte n'est plus accessible.",
      status: 'error',
    };
  }

  try {
    const data = await readThroughCache({
      load: async () => {
        const aggregateTimeline =
          await loadUsableAccountValuationTimelineAggregate({
            accountId: account.id,
            profileId: currentProfile.profile.id,
          });

        if (aggregateTimeline) {
          return {
            accountValuationTimeline: aggregateTimeline,
          };
        }

        const [positions, transactions, valuationSnapshots] = await Promise.all(
          [
            listPrismaPortfolioPositionsByAccountIdForProfile(
              currentProfile.profile.id,
              account.id,
            ),
            listPrismaPortfolioCalculationTransactionsByAccountIdForProfile(
              currentProfile.profile.id,
              account.id,
            ),
            listPrismaPortfolioCalculationValuationSnapshotsByAccountIdForProfile(
              currentProfile.profile.id,
              account.id,
            ),
          ],
        );
        const performanceData = buildAccountDetailPerformanceData({
          accountKind: account.kind,
          positions,
          transactions,
          valuationSnapshots,
        });

        return {
          accountValuationTimeline: performanceData.accountValuationTimeline,
        };
      },
      name: ACCOUNT_CACHE_NAMES.valuationTimeline,
      parts: createAccountCacheParts({
        accountId: account.id,
        profileId: currentProfile.profile.id,
      }),
      schema: accountValuationChartCacheSchema,
      scope: CACHE_SCOPES.account,
      ttlSeconds: CACHE_TTL_SECONDS.accountAggregate,
    });

    return {
      data,
      status: 'success',
    };
  } catch (error) {
    captureServerError(error, {
      event: 'account.chart.load_failed',
      operation: 'load_account_valuation_chart_data',
      route: '/accounts/[accountId]',
    });

    return {
      message:
        "Les données du graphique n'ont pas pu être chargées pour le moment.",
      status: 'error',
    };
  }
}

export type AccountInvestmentValueChartDataActionResult =
  | {
      data: AccountInvestmentValueChartCacheData;
      status: 'success';
    }
  | {
      message: string;
      status: 'error';
    };

/**
 * Loads the account investment-value timeline used by the latent gain chart
 * after higher-priority account content has rendered.
 *
 * @param accountId Account identifier from the authenticated account route.
 * @returns Investment timeline data, or a stable error state.
 */
export async function loadAccountInvestmentValueChartDataAction(
  accountId: string,
): Promise<AccountInvestmentValueChartDataActionResult> {
  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const rateLimit = await enforceCurrentProfileRateLimit({
    action: 'loadAccountInvestmentValueChartDataAction',
    currentProfile,
    policyName: RATE_LIMIT_POLICY_NAMES.readExpensive,
    scope: accountId,
  });

  if (!rateLimit.ok) {
    return {
      message: rateLimit.message,
      status: 'error',
    };
  }

  const account =
    await findPrismaPortfolioAccountByIdForProfileIncludingArchived(
      currentProfile.profile.id,
      accountId,
    );

  if (!account) {
    return {
      message: "Ce compte n'est plus accessible.",
      status: 'error',
    };
  }

  try {
    const data = await readThroughCache({
      load: async () => {
        const aggregateTimeline =
          await loadUsableAccountInvestmentValueTimelineAggregate({
            accountId: account.id,
            profileId: currentProfile.profile.id,
          });

        if (aggregateTimeline) {
          return {
            investmentValueTimeline: aggregateTimeline,
          };
        }

        const [positions, transactions, valuationSnapshots] = await Promise.all(
          [
            listPrismaPortfolioPositionsByAccountIdForProfile(
              currentProfile.profile.id,
              account.id,
            ),
            listPrismaPortfolioCalculationTransactionsByAccountIdForProfile(
              currentProfile.profile.id,
              account.id,
            ),
            listPrismaPortfolioCalculationValuationSnapshotsByAccountIdForProfile(
              currentProfile.profile.id,
              account.id,
            ),
          ],
        );

        return {
          investmentValueTimeline: buildAccountDetailInvestmentValueTimeline({
            accountKind: account.kind,
            positions,
            transactions,
            valuationSnapshots,
          }),
        };
      },
      name: ACCOUNT_CACHE_NAMES.investmentValueTimeline,
      parts: createAccountCacheParts({
        accountId: account.id,
        profileId: currentProfile.profile.id,
      }),
      schema: accountInvestmentValueChartCacheSchema,
      scope: CACHE_SCOPES.account,
      ttlSeconds: CACHE_TTL_SECONDS.accountAggregate,
    });

    return {
      data,
      status: 'success',
    };
  } catch (error) {
    captureServerError(error, {
      event: 'account.investment_value_chart.load_failed',
      operation: 'load_account_investment_value_chart_data',
      route: '/accounts/[accountId]',
    });

    return {
      message:
        "Les données du graphique de plus-values n'ont pas pu être chargées pour le moment.",
      status: 'error',
    };
  }
}

function isCacheObject(value: unknown) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

async function loadUsableAccountValuationTimelineAggregate(input: {
  accountId: string;
  profileId: string;
}) {
  const summary = await findUsablePrismaPortfolioAccountAnalyticsAggregate({
    portfolioAccountId: input.accountId,
    profileId: input.profileId,
  });

  if (!summary) {
    return null;
  }

  const rows =
    await listUsablePrismaPortfolioAccountTimelineAggregate<SerializedPortfolioAccountValuationTimelinePoint>(
      {
        granularity: PORTFOLIO_ANALYTICS_TIMELINE_GRANULARITIES.daily,
        kind: PORTFOLIO_ANALYTICS_TIMELINE_KINDS.wealth,
        portfolioAccountId: input.accountId,
        profileId: input.profileId,
      },
    );

  if (rows.length === 0) {
    return null;
  }

  return deserializeAccountWealthTimelineAggregatePoints(
    rows.map((row) => row.value),
  );
}

async function loadUsableAccountInvestmentValueTimelineAggregate(input: {
  accountId: string;
  profileId: string;
}) {
  const summary = await findUsablePrismaPortfolioAccountAnalyticsAggregate({
    portfolioAccountId: input.accountId,
    profileId: input.profileId,
  });

  if (!summary) {
    return null;
  }

  const rows =
    await listUsablePrismaPortfolioAccountTimelineAggregate<SerializedPortfolioInvestmentValueTimelinePoint>(
      {
        granularity: PORTFOLIO_ANALYTICS_TIMELINE_GRANULARITIES.daily,
        kind: PORTFOLIO_ANALYTICS_TIMELINE_KINDS.investmentValue,
        portfolioAccountId: input.accountId,
        profileId: input.profileId,
      },
    );

  if (rows.length === 0) {
    return null;
  }

  return deserializeInvestmentValueTimelineAggregatePoints(
    rows.map((row) => row.value),
  );
}
