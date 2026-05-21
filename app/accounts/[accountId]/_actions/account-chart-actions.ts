'use server';

/**
 * @fileoverview Server actions for account-detail chart data loaded after the
 * initial account route response.
 */

import { requireCurrentProfile } from '@/lib/auth/profile-runtime';
import { captureServerError } from '@/lib/observability/server-error-tracking';
import { findPrismaPortfolioAccountByIdForProfileIncludingArchived } from '@/lib/portfolio/portfolio-account-repository';
import { listPrismaPortfolioPositionsByAccountIdForProfile } from '@/lib/portfolio/portfolio-position-repository';
import { listPrismaPortfolioCalculationTransactionsByAccountIdForProfile } from '@/lib/portfolio/portfolio-transaction-repository';
import { listPrismaPortfolioCalculationValuationSnapshotsByAccountIdForProfile } from '@/lib/portfolio/portfolio-valuation-repository';
import { enforceCurrentProfileRateLimit } from '@/lib/rate-limit/actions';
import { RATE_LIMIT_POLICY_NAMES } from '@/lib/rate-limit/policies';
import type { PortfolioAccountValuationTimelinePoint } from '@/lib/types/portfolio';
import type { PortfolioInvestmentValueTimelinePoint } from '@/lib/portfolio/portfolio-performance';

import {
  buildAccountDetailInvestmentValueTimeline,
  buildAccountDetailPerformanceData,
} from '../_services/account-detail-performance-data';

export type AccountValuationChartDataActionResult =
  | {
      data: {
        accountValuationTimeline: PortfolioAccountValuationTimelinePoint[];
      };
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
  const currentProfile = await requireCurrentProfile();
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
    const [positions, transactions, valuationSnapshots] = await Promise.all([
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
    ]);
    const performanceData = buildAccountDetailPerformanceData({
      accountKind: account.kind,
      positions,
      transactions,
      valuationSnapshots,
    });

    return {
      data: {
        accountValuationTimeline: performanceData.accountValuationTimeline,
      },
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
      data: {
        investmentValueTimeline: PortfolioInvestmentValueTimelinePoint[];
      };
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
  const currentProfile = await requireCurrentProfile();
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
    const [positions, transactions, valuationSnapshots] = await Promise.all([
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
    ]);

    return {
      data: {
        investmentValueTimeline: buildAccountDetailInvestmentValueTimeline({
          accountKind: account.kind,
          positions,
          transactions,
          valuationSnapshots,
        }),
      },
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
