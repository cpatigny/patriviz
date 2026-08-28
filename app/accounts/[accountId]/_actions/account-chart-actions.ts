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
import { listPrismaPortfolioCorporateActionsByAccountIdForProfile } from '@/lib/portfolio/portfolio-corporate-action-repository';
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
type AccountChartDataActionResult<TData> =
  | {
      data: TData;
      status: 'success';
    }
  | {
      message: string;
      status: 'error';
    };

const accountValuationChartCacheSchema =
  z.custom<AccountValuationChartCacheData>(isCacheObject);
const accountInvestmentValueChartCacheSchema =
  z.custom<AccountInvestmentValueChartCacheData>(isCacheObject);

export type AccountValuationChartDataActionResult =
  AccountChartDataActionResult<AccountValuationChartCacheData>;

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
  return loadAccountChartCacheData({
    action: 'loadAccountValuationChartDataAction',
    accountId,
    cacheName: ACCOUNT_CACHE_NAMES.valuationTimeline,
    errorEvent: 'account.chart.load_failed',
    errorMessage:
      "Les données du graphique n'ont pas pu être chargées pour le moment.",
    errorOperation: 'load_account_valuation_chart_data',
    load: async ({ account, profileId }) => {
      const aggregateTimeline =
        await loadUsableAccountValuationTimelineAggregate({
          accountId: account.id,
          profileId,
        });

      if (aggregateTimeline) {
        return {
          accountValuationTimeline: aggregateTimeline,
        };
      }

      const { corporateActions, positions, transactions, valuationSnapshots } =
        await loadAccountCalculationInputs({
          accountId: account.id,
          profileId,
        });
      const performanceData = buildAccountDetailPerformanceData({
        accountKind: account.kind,
        corporateActions,
        positions,
        transactions,
        valuationSnapshots,
      });

      return {
        accountValuationTimeline: performanceData.accountValuationTimeline,
      };
    },
    schema: accountValuationChartCacheSchema,
  });
}
export type AccountInvestmentValueChartDataActionResult =
  AccountChartDataActionResult<AccountInvestmentValueChartCacheData>;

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
  return loadAccountChartCacheData({
    action: 'loadAccountInvestmentValueChartDataAction',
    accountId,
    cacheName: ACCOUNT_CACHE_NAMES.investmentValueTimeline,
    errorEvent: 'account.investment_value_chart.load_failed',
    errorMessage:
      "Les données du graphique de plus-values n'ont pas pu être chargées pour le moment.",
    errorOperation: 'load_account_investment_value_chart_data',
    load: async ({ account, profileId }) => {
      const aggregateTimeline =
        await loadUsableAccountInvestmentValueTimelineAggregate({
          accountId: account.id,
          profileId,
        });

      if (aggregateTimeline) {
        return {
          investmentValueTimeline: aggregateTimeline,
        };
      }

      const { corporateActions, positions, transactions, valuationSnapshots } =
        await loadAccountCalculationInputs({
          accountId: account.id,
          profileId,
        });

      return {
        investmentValueTimeline: buildAccountDetailInvestmentValueTimeline({
          accountKind: account.kind,
          corporateActions,
          positions,
          transactions,
          valuationSnapshots,
        }),
      };
    },
    schema: accountInvestmentValueChartCacheSchema,
  });
}

async function loadAccountChartCacheData<TData>({
  accountId,
  action,
  cacheName,
  errorEvent,
  errorMessage,
  errorOperation,
  load,
  schema,
}: {
  accountId: string;
  action:
    | 'loadAccountInvestmentValueChartDataAction'
    | 'loadAccountValuationChartDataAction';
  cacheName: string;
  errorEvent: string;
  errorMessage: string;
  errorOperation: string;
  load: (input: {
    account: NonNullable<
      Awaited<
        ReturnType<
          typeof findPrismaPortfolioAccountByIdForProfileIncludingArchived
        >
      >
    >;
    profileId: string;
  }) => Promise<TData>;
  schema: z.ZodType<TData>;
}): Promise<AccountChartDataActionResult<TData>> {
  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const rateLimit = await enforceCurrentProfileRateLimit({
    action,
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
      load: () =>
        load({
          account,
          profileId: currentProfile.profile.id,
        }),
      name: cacheName,
      parts: createAccountCacheParts({
        accountId: account.id,
        profileId: currentProfile.profile.id,
      }),
      schema,
      scope: CACHE_SCOPES.account,
      ttlSeconds: CACHE_TTL_SECONDS.accountAggregate,
    });

    return {
      data,
      status: 'success',
    };
  } catch (error) {
    captureServerError(error, {
      event: errorEvent,
      operation: errorOperation,
      route: '/accounts/[accountId]',
    });

    return {
      message: errorMessage,
      status: 'error',
    };
  }
}

async function loadAccountCalculationInputs(input: {
  accountId: string;
  profileId: string;
}) {
  const [corporateActions, positions, transactions, valuationSnapshots] =
    await Promise.all([
      listPrismaPortfolioCorporateActionsByAccountIdForProfile(
        input.profileId,
        input.accountId,
      ),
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
    ]);

  return {
    corporateActions,
    positions,
    transactions,
    valuationSnapshots,
  };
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
