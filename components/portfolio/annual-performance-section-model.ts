/**
 * @fileoverview Serializable annual performance row contract shared by server
 * loaders, server actions, and the annual performance UI.
 */

import type Decimal from 'decimal.js';

import type {
  PortfolioAnnualPerformanceMethod,
  PortfolioAnnualPerformanceStatus,
  PortfolioAnnualPerformanceSummary,
} from '@/lib/portfolio/portfolio-annual-performance';

type AnnualPerformanceDisplayValue = Decimal.Value;

/**
 * Serializable row consumed by the annual performance section.
 */
export type AnnualPerformanceSectionRow = {
  endValue: AnnualPerformanceDisplayValue | null;
  endValuedAt: Date | string | null;
  gainLossAmount: AnnualPerformanceDisplayValue | null;
  label: string;
  method: PortfolioAnnualPerformanceMethod;
  netCashContributionsAmount?: AnnualPerformanceDisplayValue;
  performanceNeutralizedFlowsAmount: AnnualPerformanceDisplayValue;
  performanceRate: number | null;
  startValue: AnnualPerformanceDisplayValue | null;
  startValuedAt: Date | string | null;
  status: PortfolioAnnualPerformanceStatus;
  usesCarriedEndValue: boolean;
  usesCarriedStartValue: boolean;
  year: number;
};

/**
 * Converts Decimal-backed annual performance rows into values that can cross
 * Server Component and Server Action boundaries consistently.
 *
 * @param rows Annual performance rows returned by the pure domain helper.
 * @returns Rows with decimal values represented as plain decimal strings.
 */
export function serializeAnnualPerformanceSectionRows(
  rows: readonly PortfolioAnnualPerformanceSummary[],
): AnnualPerformanceSectionRow[] {
  return rows.map((row) => ({
    ...row,
    endValue: row.endValue?.toFixed(2) ?? null,
    endValuedAt: row.endValuedAt?.toISOString() ?? null,
    gainLossAmount: row.gainLossAmount?.toFixed(2) ?? null,
    netCashContributionsAmount: row.netCashContributionsAmount.toFixed(2),
    performanceNeutralizedFlowsAmount:
      row.performanceNeutralizedFlowsAmount.toFixed(2),
    startValue: row.startValue?.toFixed(2) ?? null,
    startValuedAt: row.startValuedAt?.toISOString() ?? null,
  }));
}
