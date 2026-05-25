/**
 * @fileoverview Dashboard tax estimate summary builder.
 */

import type { ProfileSummary } from '@/lib/auth/profile';
import { PORTFOLIO_ACCOUNT_KIND_LABELS } from '@/lib/constants/portfolio';
import {
  calculatePortfolioUnrealizedGainTaxEstimateSummary,
  createPortfolioTaxProfile,
} from '@/lib/portfolio/tax/estimates/portfolio-tax-estimates';
import { getUsableCapitalLossCarryforwardBuckets } from '@/lib/portfolio/tax/shared/portfolio-tax-carryforwards';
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
import {
  calculateDashboardTaxEstimateSummary,
  calculateDashboardUnrealizedGainTaxEstimates,
} from './dashboard-tax-calculations';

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

export type DashboardTaxSummaryWealthPoint = {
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
  const taxEstimateSummary = calculateDashboardTaxEstimateSummary({
    accountAnalytics,
    estimatedAt,
    latestWealthPoint,
    taxProfile,
    usableCapitalLossCarryforwardBuckets,
  });
  const accountUnrealizedGainTaxEstimates =
    calculateDashboardUnrealizedGainTaxEstimates({
      accountAnalytics,
      estimatedAt,
      taxProfile,
      usableCapitalLossCarryforwardBuckets,
    });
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
