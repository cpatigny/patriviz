import { describe, expect, it } from '@jest/globals';

import {
  getTaxMarginalIncomeRateBracket,
  getTaxMarginalIncomeRateValue,
  TAX_MARGINAL_INCOME_RATE_BRACKETS,
  TAX_MARGINAL_INCOME_RATES,
} from './profile-tax-settings';

describe('profile tax settings', () => {
  it('keeps marginal income tax rates and income ranges in configurable order', () => {
    expect(TAX_MARGINAL_INCOME_RATE_BRACKETS).toEqual([
      {
        incomeRangeLabel: 'jusqu’à 11 600 € par part',
        label: '0 %',
        value: 'RATE_0',
      },
      {
        incomeRangeLabel: 'de 11 601 € à 29 579 € par part',
        label: '11 %',
        value: 'RATE_11',
      },
      {
        incomeRangeLabel: 'de 29 580 € à 84 577 € par part',
        label: '30 %',
        value: 'RATE_30',
      },
      {
        incomeRangeLabel: 'de 84 578 € à 181 917 € par part',
        label: '41 %',
        value: 'RATE_41',
      },
      {
        incomeRangeLabel: 'au-delà de 181 917 € par part',
        label: '45 %',
        value: 'RATE_45',
      },
    ]);
  });

  it('maps persisted marginal income tax rates to decimal tax rates', () => {
    expect(
      getTaxMarginalIncomeRateValue(TAX_MARGINAL_INCOME_RATES.rate30),
    ).toBe(0.3);
    expect(
      getTaxMarginalIncomeRateBracket(TAX_MARGINAL_INCOME_RATES.rate30),
    ).toMatchObject({
      incomeRangeLabel: 'de 29 580 € à 84 577 € par part',
      label: '30 %',
    });
  });
});
