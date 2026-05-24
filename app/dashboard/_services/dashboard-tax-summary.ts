/**
 * @fileoverview Dashboard tax estimate summary builder.
 */

import type { ProfileSummary } from '@/lib/auth/profile';
import {
  PORTFOLIO_ACCOUNT_KIND_LABELS,
  PORTFOLIO_ACCOUNT_KINDS,
} from '@/lib/constants/portfolio';
import { calculatePortfolioUnrealizedGainLoss } from '@/lib/portfolio/portfolio-performance';
import {
  calculatePortfolioAccountTaxEstimate,
  calculatePortfolioTaxEstimate,
  calculatePortfolioUnrealizedGainTaxEstimate,
  calculatePortfolioUnrealizedGainTaxEstimateSummary,
  createPortfolioTaxProfile,
  type PortfolioTaxProfile,
} from '@/lib/portfolio/tax/estimates/portfolio-tax-estimates';
import {
  allocateCapitalLossCarryforwards,
  getUsableCapitalLossCarryforwardBuckets,
  type CapitalLossCarryforwardBucket,
} from '@/lib/portfolio/tax/shared/portfolio-tax-carryforwards';
import { moneyAmountToCents } from '@/lib/portfolio/tax/shared/portfolio-tax-money';
import type {
  PortfolioAccountKind,
  PortfolioPerAnnuityType,
  PortfolioPerContributionDeductibility,
  PortfolioPositionSummary,
  PortfolioTaxExitMode,
  PortfolioTaxLotSummary,
  PortfolioTransactionSummary,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';

import type { DashboardUnrealizedGainLossBreakdownRow } from '../_components/unrealized-gain-loss-account-breakdown';

export type DashboardTaxSummaryAccount = {
  accountId: string;
  accountKind: PortfolioAccountKind;
  accountName: string;
  latestValuationSnapshots: readonly PortfolioValuationSnapshotSummary[];
  openedAt: Date;
  perAnnuityStartAge: number | null | undefined;
  perAnnuityType: PortfolioPerAnnuityType | null | undefined;
  perContributionDeductibility: PortfolioPerContributionDeductibility | null;
  perDeductedContributionShareBps: number | null | undefined;
  positions: readonly PortfolioPositionSummary[];
  taxExitMode: PortfolioTaxExitMode | null;
  taxLots: readonly PortfolioTaxLotSummary[];
  transactions: readonly PortfolioTransactionSummary[];
};

type DashboardTaxSummaryWealthPoint = {
  accounts: readonly {
    accountId: string;
    totalValue: string;
  }[];
};

/**
 * Builds dashboard tax estimates and after-tax unrealized-gain breakdowns.
 *
 * @param input Profile tax settings, account analytics, and wealth timeline.
 * @returns Tax estimate summaries and account-level taxable gain rows.
 */
export function createDashboardTaxSummary(input: {
  accountAnalytics: readonly DashboardTaxSummaryAccount[];
  profile: ProfileSummary;
  wealthTimeline: readonly DashboardTaxSummaryWealthPoint[];
}) {
  const { accountAnalytics, profile, wealthTimeline } = input;
  const latestWealthPoint = wealthTimeline.at(0);
  const latestWealthAccountsById = new Map(
    latestWealthPoint?.accounts.map((account) => [
      account.accountId,
      account,
    ]) ?? [],
  );
  const taxProfile = createPortfolioTaxProfile({
    taxCapitalLossCarryforwardAmount: profile.taxCapitalLossCarryforwardAmount,
    taxCapitalLossCarryforwards: profile.taxCapitalLossCarryforwards,
    taxCapitalLossCarryforwardTaxYear:
      profile.taxCapitalLossCarryforwardTaxYear,
    taxHouseholdStatus: profile.taxHouseholdStatus,
    taxMarginalIncomeRate: profile.taxMarginalIncomeRate,
  });
  const estimatedAt = new Date();
  const usableCapitalLossCarryforwardBuckets =
    getUsableCapitalLossCarryforwardBuckets(
      taxProfile.capitalLossCarryforwardBuckets,
      estimatedAt,
    );
  const createAccountTaxEstimateWithCarryforward = (
    account: DashboardTaxSummaryAccount,
    latestAccountValue: NonNullable<
      typeof latestWealthPoint
    >['accounts'][number],
    remainingCapitalLossCarryforwardBuckets: CapitalLossCarryforwardBucket[],
  ) => {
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
  };
  const taxEstimateSummary =
    latestWealthPoint && latestWealthPoint.accounts.length > 0
      ? calculatePortfolioTaxEstimate(
          accountAnalytics.reduce<{
            estimates: ReturnType<
              typeof calculatePortfolioAccountTaxEstimate
            >[];
            remainingCapitalLossCarryforwardBuckets: CapitalLossCarryforwardBucket[];
          }>(
            (accumulator, account) => {
              const latestAccountValue = latestWealthAccountsById.get(
                account.accountId,
              );

              if (!latestAccountValue) {
                return accumulator;
              }

              const accountTaxEstimate =
                createAccountTaxEstimateWithCarryforward(
                  account,
                  latestAccountValue,
                  accumulator.remainingCapitalLossCarryforwardBuckets,
                );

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
          ).estimates,
        )
      : null;
  const accountUnrealizedGainTaxEstimates = accountAnalytics.reduce<{
    estimates: {
      accountId: string;
      accountKind: PortfolioAccountKind;
      accountName: string;
      estimate: ReturnType<typeof calculatePortfolioUnrealizedGainTaxEstimate>;
      unrealizedGainLoss: ReturnType<
        typeof calculatePortfolioUnrealizedGainLoss
      >;
    }[];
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
      const taxProfileWithCarryforwardAllocation =
        createTaxProfileWithCarryforwardAllocation(
          taxProfile,
          capitalLossCarryforwardAllocation,
        );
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
        taxProfile: taxProfileWithCarryforwardAllocation,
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
  const unrealizedGainTaxEstimateSummary =
    calculatePortfolioUnrealizedGainTaxEstimateSummary(
      accountUnrealizedGainTaxEstimates.map((account) => account.estimate),
    );
  const unrealizedGainLossBreakdown = accountAnalytics
    .map((account) => {
      const accountUnrealizedGainTaxEstimate =
        accountUnrealizedGainTaxEstimates.find(
          (estimate) => estimate.accountId === account.accountId,
        );

      return createDashboardUnrealizedGainLossBreakdownRow(
        account.accountId,
        account.accountKind,
        account.accountName,
        accountUnrealizedGainTaxEstimate?.unrealizedGainLoss?.amount ?? '0.00',
        accountUnrealizedGainTaxEstimate?.estimate.afterTaxGainCents ?? null,
        accountUnrealizedGainTaxEstimate?.estimate.status ?? 'not_estimable',
      );
    })
    .filter(isNonZeroDashboardUnrealizedGainLossBreakdownRow)
    .sort(compareDashboardUnrealizedGainLossBreakdownRowsByAbsoluteValue);

  return {
    estimatedAt,
    taxEstimateSummary,
    unrealizedGainLossBreakdown,
    unrealizedGainTaxEstimateSummary,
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

function createDashboardUnrealizedGainLossBreakdownRow(
  accountId: string,
  accountKind: PortfolioAccountKind,
  accountName: string,
  grossValue: string,
  afterTaxGainCents: number | null,
  status: DashboardUnrealizedGainLossBreakdownRow['status'],
): DashboardUnrealizedGainLossBreakdownRow {
  return {
    accountId,
    accountName,
    afterTaxGainCents,
    grossValue,
    secondaryLabel: PORTFOLIO_ACCOUNT_KIND_LABELS[accountKind],
    status,
  };
}

function isNonZeroDashboardUnrealizedGainLossBreakdownRow(
  row: DashboardUnrealizedGainLossBreakdownRow,
) {
  return Number(row.grossValue) !== 0;
}

function compareDashboardUnrealizedGainLossBreakdownRowsByAbsoluteValue(
  left: DashboardUnrealizedGainLossBreakdownRow,
  right: DashboardUnrealizedGainLossBreakdownRow,
) {
  return Math.abs(Number(right.grossValue)) - Math.abs(Number(left.grossValue));
}
