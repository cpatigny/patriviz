/**
 * @fileoverview UTC cutovers for date-sensitive tax and annual aggregates.
 */
import type { PortfolioTaxLotSummary } from '@/lib/types/portfolio';
import {
  PORTFOLIO_TAX_RULES,
  type PortfolioTaxRuleConfig,
} from './tax/rules/portfolio-tax-rules';

/**
 * Expire on the earliest future account anniversary used by the tax engine,
 * fiscal year, rule boundary or tax-lot event. Extra anniversaries on other
 * account types are safe and avoid encoding product eligibility here.
 * @param asOf Calculation date.
 * @param openedAt Account opening business date.
 * @param lots Dated fiscal records.
 * @returns Exclusive ISO instant for the persisted summary.
 */
export function nextAnalyticsCutover(
  asOf: Date,
  openedAt: Date,
  lots: readonly PortfolioTaxLotSummary[],
) {
  let earliest = Date.UTC(asOf.getUTCFullYear() + 1, 0, 1);
  function consider(at: Date | null) {
    if (at && at > asOf && at.getTime() < earliest) earliest = at.getTime();
  }
  for (const age of [5, 8, 12]) {
    const date = new Date(openedAt);
    date.setUTCFullYear(openedAt.getUTCFullYear() + age);
    consider(date);
  }
  for (const lot of lots) {
    consider(lot.acquiredAt);
    consider(lot.availableAt);
    consider(lot.disposedAt);
  }
  const rules: PortfolioTaxRuleConfig[] = Object.values(PORTFOLIO_TAX_RULES);
  for (const rule of rules) {
    consider(new Date(rule.effectiveFrom));
    if (rule.effectiveTo) {
      const dayAfter = new Date(rule.effectiveTo);
      dayAfter.setUTCDate(dayAfter.getUTCDate() + 1);
      consider(dayAfter);
    }
  }
  return new Date(earliest).toISOString();
}
