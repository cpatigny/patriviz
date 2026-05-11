import { describe, expect, it } from '@jest/globals';

import {
  getPortfolioTaxRuleSourceNotes,
  PORTFOLIO_TAX_RULES,
} from './portfolio-tax-rules';

describe('portfolio tax rules', () => {
  it('returns official source notes for a known tax rule id', () => {
    expect(
      getPortfolioTaxRuleSourceNotes(
        PORTFOLIO_TAX_RULES.pfu2026CapitalIncome.id,
      ),
    ).toEqual(PORTFOLIO_TAX_RULES.pfu2026CapitalIncome.sourceNotes);
  });

  it('returns an empty source list for unknown or empty tax rule ids', () => {
    expect(getPortfolioTaxRuleSourceNotes('UNKNOWN_RULE')).toEqual([]);
    expect(getPortfolioTaxRuleSourceNotes(null)).toEqual([]);
    expect(getPortfolioTaxRuleSourceNotes(undefined)).toEqual([]);
  });
});
