/**
 * @fileoverview Carryforward-aware dashboard tax estimate calculations.
 */

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
import { calculatePortfolioUnrealizedGainLoss } from '@/lib/portfolio/portfolio-performance';
import {
  calculatePortfolioAccountTaxEstimate,
  calculatePortfolioTaxEstimate,
  calculatePortfolioUnrealizedGainTaxEstimate,
  type PortfolioTaxProfile,
} from '@/lib/portfolio/tax/estimates/portfolio-tax-estimates';
import {
  allocateCapitalLossCarryforwards,
  type CapitalLossCarryforwardBucket,
} from '@/lib/portfolio/tax/shared/portfolio-tax-carryforwards';
import { moneyAmountToCents } from '@/lib/portfolio/tax/shared/portfolio-tax-money';
import type { PortfolioAccountKind } from '@/lib/types/portfolio';

import type {
  DashboardTaxSummaryAccount,
  DashboardTaxSummaryWealthPoint,
} from './dashboard-tax-summary';

export type DashboardAccountUnrealizedGainTaxEstimate = {
  accountId: string;
  accountKind: PortfolioAccountKind;
  accountName: string;
  estimate: ReturnType<typeof calculatePortfolioUnrealizedGainTaxEstimate>;
  unrealizedGainLoss: ReturnType<typeof calculatePortfolioUnrealizedGainLoss>;
};

/**
 * Calculates the dashboard portfolio-level after-tax estimate while consuming
 * capital-loss carryforwards in account order.
 *
 * @param input Account analytics, latest wealth values, tax profile, and
 * available carryforward buckets.
 * @returns Portfolio tax estimate summary, or null when no wealth values exist.
 */
export function calculateDashboardTaxEstimateSummary(input: {
  accountAnalytics: readonly DashboardTaxSummaryAccount[];
  estimatedAt: Date;
  latestWealthPoint: DashboardTaxSummaryWealthPoint | undefined;
  taxProfile: PortfolioTaxProfile;
  usableCapitalLossCarryforwardBuckets: CapitalLossCarryforwardBucket[];
}) {
  const {
    accountAnalytics,
    estimatedAt,
    latestWealthPoint,
    taxProfile,
    usableCapitalLossCarryforwardBuckets,
  } = input;

  if (!latestWealthPoint || latestWealthPoint.accounts.length === 0) {
    return null;
  }

  const latestWealthAccountsById = new Map(
    latestWealthPoint.accounts.map((account) => [account.accountId, account]),
  );
  const accountEstimates = accountAnalytics.reduce<{
    estimates: ReturnType<typeof calculatePortfolioAccountTaxEstimate>[];
    remainingCapitalLossCarryforwardBuckets: CapitalLossCarryforwardBucket[];
  }>(
    (accumulator, account) => {
      const latestAccountValue = latestWealthAccountsById.get(
        account.accountId,
      );

      if (!latestAccountValue) {
        return accumulator;
      }

      const accountTaxEstimate = calculateAccountTaxEstimateWithCarryforward({
        account,
        estimatedAt,
        latestAccountValue,
        remainingCapitalLossCarryforwardBuckets:
          accumulator.remainingCapitalLossCarryforwardBuckets,
        taxProfile,
      });

      accumulator.remainingCapitalLossCarryforwardBuckets =
        accountTaxEstimate.remainingCapitalLossCarryforwardBuckets;
      accumulator.estimates.push(accountTaxEstimate.estimate);

      return accumulator;
    },
    {
      estimates: [],
      remainingCapitalLossCarryforwardBuckets:
        usableCapitalLossCarryforwardBuckets,
    },
  ).estimates;

  return calculatePortfolioTaxEstimate(accountEstimates);
}

/**
 * Calculates after-tax unrealized gain estimates for dashboard account rows
 * while consuming capital-loss carryforwards in account order.
 *
 * @param input Account analytics, tax profile, estimate timestamp, and
 * available carryforward buckets.
 * @returns Account-level unrealized gain estimates with gross gain summaries.
 */
export function calculateDashboardUnrealizedGainTaxEstimates(input: {
  accountAnalytics: readonly DashboardTaxSummaryAccount[];
  estimatedAt: Date;
  taxProfile: PortfolioTaxProfile;
  usableCapitalLossCarryforwardBuckets: CapitalLossCarryforwardBucket[];
}): DashboardAccountUnrealizedGainTaxEstimate[] {
  const {
    accountAnalytics,
    estimatedAt,
    taxProfile,
    usableCapitalLossCarryforwardBuckets,
  } = input;

  return accountAnalytics.reduce<{
    estimates: DashboardAccountUnrealizedGainTaxEstimate[];
    remainingCapitalLossCarryforwardBuckets: CapitalLossCarryforwardBucket[];
  }>(
    (accumulator, account) => {
      const accountUnrealizedGainLoss = calculatePortfolioUnrealizedGainLoss([
        {
          accountName: account.accountName,
          accountKind: account.accountKind,
          positions: account.positions,
          transactions: account.transactions,
          valuationSnapshots: account.latestValuationSnapshots,
        },
      ]);

      const capitalLossCarryforwardAllocation =
        account.accountKind === PORTFOLIO_ACCOUNT_KINDS.brokerage
          ? allocateCapitalLossCarryforwards({
              buckets: accumulator.remainingCapitalLossCarryforwardBuckets,
              taxableGainCents: moneyAmountToCents(
                accountUnrealizedGainLoss?.amount ?? '0.00',
              ),
            })
          : null;
      const capitalLossCarryforwardCents =
        capitalLossCarryforwardAllocation?.allocatedCents ?? 0;
      const estimate = calculatePortfolioUnrealizedGainTaxEstimate({
        accountId: account.accountId,
        accountKind: account.accountKind,
        accountName: account.accountName,
        estimatedAt,
        openedAt: account.openedAt,
        perAnnuityStartAge: account.perAnnuityStartAge,
        perAnnuityType: account.perAnnuityType,
        perContributionDeductibility: account.perContributionDeductibility,
        perDeductedContributionShareBps:
          account.perDeductedContributionShareBps,
        taxExitMode: account.taxExitMode,
        taxLots: account.taxLots,
        taxProfile: createTaxProfileWithCarryforwardAllocation(
          taxProfile,
          capitalLossCarryforwardAllocation,
        ),
        unrealizedGainLoss: accountUnrealizedGainLoss,
      });

      if (
        account.accountKind === PORTFOLIO_ACCOUNT_KINDS.brokerage &&
        capitalLossCarryforwardCents > 0
      ) {
        accumulator.remainingCapitalLossCarryforwardBuckets =
          capitalLossCarryforwardAllocation?.remainingBuckets ?? [];
      }

      accumulator.estimates.push({
        accountId: account.accountId,
        accountKind: account.accountKind,
        accountName: account.accountName,
        estimate,
        unrealizedGainLoss: accountUnrealizedGainLoss,
      });

      return accumulator;
    },
    {
      estimates: [],
      remainingCapitalLossCarryforwardBuckets:
        usableCapitalLossCarryforwardBuckets,
    },
  ).estimates;
}

function calculateAccountTaxEstimateWithCarryforward({
  account,
  estimatedAt,
  latestAccountValue,
  remainingCapitalLossCarryforwardBuckets,
  taxProfile,
}: {
  account: DashboardTaxSummaryAccount;
  estimatedAt: Date;
  latestAccountValue: DashboardTaxSummaryWealthPoint['accounts'][number];
  remainingCapitalLossCarryforwardBuckets: CapitalLossCarryforwardBucket[];
  taxProfile: PortfolioTaxProfile;
}) {
  const accountTaxInput = {
    accountKind: account.accountKind,
    accountId: account.accountId,
    accountName: account.accountName,
    estimatedAt,
    grossValue: latestAccountValue.totalValue,
    openedAt: account.openedAt,
    perAnnuityStartAge: account.perAnnuityStartAge,
    perAnnuityType: account.perAnnuityType,
    perContributionDeductibility: account.perContributionDeductibility,
    perDeductedContributionShareBps: account.perDeductedContributionShareBps,
    positions: account.positions,
    taxExitMode: account.taxExitMode,
    taxLots: account.taxLots,
    transactions: account.transactions,
    valuationSnapshots: account.latestValuationSnapshots,
  };
  const baselineAccountTaxEstimate =
    account.accountKind === PORTFOLIO_ACCOUNT_KINDS.brokerage &&
    remainingCapitalLossCarryforwardBuckets.length > 0
      ? calculatePortfolioAccountTaxEstimate({
          ...accountTaxInput,
          taxProfile: {
            ...taxProfile,
            capitalLossCarryforwardBuckets: [],
            capitalLossCarryforwardCents: 0,
          },
        })
      : null;
  const capitalLossCarryforwardAllocation =
    baselineAccountTaxEstimate?.taxableGainCents !== null &&
    baselineAccountTaxEstimate?.taxableGainCents !== undefined
      ? allocateCapitalLossCarryforwards({
          buckets: remainingCapitalLossCarryforwardBuckets,
          taxableGainCents: baselineAccountTaxEstimate.taxableGainCents,
        })
      : null;

  return {
    estimate: calculatePortfolioAccountTaxEstimate({
      ...accountTaxInput,
      taxProfile: createTaxProfileWithCarryforwardAllocation(
        taxProfile,
        capitalLossCarryforwardAllocation,
      ),
    }),
    remainingCapitalLossCarryforwardBuckets:
      capitalLossCarryforwardAllocation?.remainingBuckets ??
      remainingCapitalLossCarryforwardBuckets,
  };
}

function createTaxProfileWithCarryforwardAllocation(
  taxProfile: PortfolioTaxProfile,
  carryforwardAllocation: ReturnType<
    typeof allocateCapitalLossCarryforwards
  > | null,
): PortfolioTaxProfile {
  return {
    ...taxProfile,
    capitalLossCarryforwardBuckets:
      carryforwardAllocation?.allocations.map((allocation) => ({
        amountCents: allocation.allocatedCents,
        taxYear: allocation.taxYear,
      })) ?? [],
    capitalLossCarryforwardCents: carryforwardAllocation?.allocatedCents ?? 0,
  };
}
