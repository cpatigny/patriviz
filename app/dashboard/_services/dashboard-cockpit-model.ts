/**
 * @fileoverview Pure display models for the financial dashboard cockpit.
 */

import { calculatePortfolioIncomeAndFees } from '@/lib/portfolio/portfolio-ledger';
import {
  centsToMoneyAmount,
  moneyAmountToCents,
} from '@/lib/portfolio/tax/shared/portfolio-tax-money';
import type { PortfolioTransactionSummary } from '@/lib/types/portfolio';

type DashboardCockpitTransaction = Pick<
  PortfolioTransactionSummary,
  'amount' | 'assetType' | 'executedAt' | 'feeAmount' | 'kind'
>;

type DashboardAnnualPerformanceRow = {
  endValue: MoneyValue | null;
  gainLossAmount: MoneyValue | null;
  netCashContributionsAmount?: MoneyValue;
  performanceRate: number | null;
  startValue: MoneyValue | null;
  status:
    | 'complete'
    | 'insufficient_performance_data'
    | 'missing_end_value'
    | 'missing_start_value';
  year: number;
};

type MoneyValue = bigint | number | string | { toString(): string };

export const DASHBOARD_VALUATION_FRESHNESS_DAYS = 45;

type DashboardValuationFreshnessAccount = {
  accountId: string;
  accountName: string;
  hasValuablePositions: boolean;
  valuedAt: Date | null;
};

/**
 * Identifies invested accounts whose latest valuation is older than the
 * dashboard's monthly-friendly freshness window.
 */
export function createDashboardValuationFreshness(input: {
  accounts: readonly DashboardValuationFreshnessAccount[];
  now: Date;
}) {
  const cutoff =
    input.now.getTime() -
    DASHBOARD_VALUATION_FRESHNESS_DAYS * 24 * 60 * 60 * 1000;

  return {
    observedAt: input.now,
    staleAccounts: input.accounts
      .filter(
        (account) =>
          account.hasValuablePositions &&
          (!account.valuedAt || account.valuedAt.getTime() < cutoff),
      )
      .map(({ accountId, accountName, valuedAt }) => ({
        accountId,
        accountName,
        valuedAt,
      })),
    thresholdDays: DASHBOARD_VALUATION_FRESHNESS_DAYS,
  };
}

/**
 * Builds the current calendar-year reconciliation shown in the cockpit.
 * The annual performance row provides the neutralized gain and contribution
 * totals, while income and fees are recomputed from transactions in the same
 * calendar year.
 *
 * @param input Annual rows, transaction ledger and clock used for year scope.
 * @returns A fully reconciled YTD model, or null when no current-year row exists.
 */
export function createDashboardYtdReconciliation(input: {
  annualPerformanceRows: readonly DashboardAnnualPerformanceRow[];
  now: Date;
  transactions: readonly DashboardCockpitTransaction[];
}) {
  const year = input.now.getUTCFullYear();
  const annualRow = input.annualPerformanceRows.find(
    (row) => row.year === year,
  );

  if (
    !annualRow ||
    annualRow.startValue === null ||
    annualRow.endValue === null
  ) {
    return null;
  }

  const yearTransactions = input.transactions.filter(
    (transaction) => transaction.executedAt.getUTCFullYear() === year,
  );
  const incomeAndFees = calculatePortfolioIncomeAndFees(yearTransactions);
  const startValue = String(annualRow.startValue);
  const endValue = String(annualRow.endValue);
  const gainLossAmount = String(annualRow.gainLossAmount ?? '0.00');
  const netCashContributions = String(
    annualRow.netCashContributionsAmount ?? '0.00',
  );
  const gainLossCents = moneyAmountToCents(gainLossAmount);
  const incomeCents = moneyAmountToCents(incomeAndFees.incomeTotal);
  const feesCents = moneyAmountToCents(incomeAndFees.feesTotal);
  const variationCents =
    moneyAmountToCents(endValue) - moneyAmountToCents(startValue);

  return {
    endValue,
    fees: incomeAndFees.feesTotal,
    income: incomeAndFees.incomeTotal,
    marketEffect: centsToMoneyAmount(gainLossCents - incomeCents + feesCents),
    netCashContributions,
    performanceRate: annualRow.performanceRate,
    startValue,
    status: annualRow.status,
    variation: centsToMoneyAmount(variationCents),
    year,
  };
}
