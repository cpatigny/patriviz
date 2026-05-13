import { describe, expect, it } from '@jest/globals';

import {
  TAX_HOUSEHOLD_STATUSES,
  TAX_MARGINAL_INCOME_RATES,
} from '@/lib/auth/profile-tax-settings';

import { parseProfileTaxSettingsFormData } from './profile-tax-settings';

describe('parseProfileTaxSettingsFormData', () => {
  it('accepts an empty household status as unknown', () => {
    const formData = new FormData();
    formData.set('taxHouseholdStatus', '');

    expect(parseProfileTaxSettingsFormData(formData)).toEqual({
      data: {
        taxCapitalLossCarryforwardAmount: null,
        taxCapitalLossCarryforwards: [],
        taxCapitalLossCarryforwardTaxYear: null,
        taxHouseholdStatus: null,
        taxMarginalIncomeRate: null,
      },
      ok: true,
    });
  });

  it('accepts supported household statuses', () => {
    const formData = new FormData();
    formData.set('taxHouseholdStatus', TAX_HOUSEHOLD_STATUSES.couple);

    expect(parseProfileTaxSettingsFormData(formData)).toEqual({
      data: {
        taxCapitalLossCarryforwardAmount: null,
        taxCapitalLossCarryforwards: [],
        taxCapitalLossCarryforwardTaxYear: null,
        taxHouseholdStatus: TAX_HOUSEHOLD_STATUSES.couple,
        taxMarginalIncomeRate: null,
      },
      ok: true,
    });
  });

  it('accepts supported marginal income tax rates', () => {
    const formData = new FormData();
    formData.set('taxHouseholdStatus', TAX_HOUSEHOLD_STATUSES.single);
    formData.set('taxMarginalIncomeRate', TAX_MARGINAL_INCOME_RATES.rate30);

    expect(parseProfileTaxSettingsFormData(formData)).toEqual({
      data: {
        taxCapitalLossCarryforwardAmount: null,
        taxCapitalLossCarryforwards: [],
        taxCapitalLossCarryforwardTaxYear: null,
        taxHouseholdStatus: TAX_HOUSEHOLD_STATUSES.single,
        taxMarginalIncomeRate: TAX_MARGINAL_INCOME_RATES.rate30,
      },
      ok: true,
    });
  });

  it('rejects unsupported household statuses', () => {
    const formData = new FormData();
    formData.set('taxHouseholdStatus', 'HOUSEHOLD');

    expect(parseProfileTaxSettingsFormData(formData)).toEqual({
      code: 'INVALID_TAX_HOUSEHOLD_STATUS',
      ok: false,
    });
  });

  it('rejects unsupported marginal income tax rates', () => {
    const formData = new FormData();
    formData.set('taxMarginalIncomeRate', 'RATE_99');

    expect(parseProfileTaxSettingsFormData(formData)).toEqual({
      code: 'INVALID_TAX_MARGINAL_INCOME_RATE',
      ok: false,
    });
  });

  it('normalizes optional capital loss carryforward amounts', () => {
    const formData = new FormData();
    formData.set('taxCapitalLossCarryforwardAmount', '1 234,5');
    formData.set('taxCapitalLossCarryforwardTaxYear', '2025');

    expect(parseProfileTaxSettingsFormData(formData)).toEqual({
      data: {
        taxCapitalLossCarryforwardAmount: '1234.50',
        taxCapitalLossCarryforwards: [{ amount: '1234.50', taxYear: 2025 }],
        taxCapitalLossCarryforwardTaxYear: 2025,
        taxHouseholdStatus: null,
        taxMarginalIncomeRate: null,
      },
      ok: true,
    });
  });

  it('normalizes and sorts yearly capital loss carryforward rows', () => {
    const formData = new FormData();
    formData.append('taxCapitalLossCarryforwardAmounts', '300,00');
    formData.append('taxCapitalLossCarryforwardTaxYears', '2025');
    formData.append('taxCapitalLossCarryforwardAmounts', '100.50');
    formData.append('taxCapitalLossCarryforwardTaxYears', '2024');

    expect(parseProfileTaxSettingsFormData(formData)).toEqual({
      data: {
        taxCapitalLossCarryforwardAmount: '100.50',
        taxCapitalLossCarryforwards: [
          { amount: '100.50', taxYear: 2024 },
          { amount: '300.00', taxYear: 2025 },
        ],
        taxCapitalLossCarryforwardTaxYear: 2024,
        taxHouseholdStatus: null,
        taxMarginalIncomeRate: null,
      },
      ok: true,
    });
  });

  it('rejects duplicate yearly capital loss carryforward tax years', () => {
    const formData = new FormData();
    formData.append('taxCapitalLossCarryforwardAmounts', '300.00');
    formData.append('taxCapitalLossCarryforwardTaxYears', '2025');
    formData.append('taxCapitalLossCarryforwardAmounts', '100.00');
    formData.append('taxCapitalLossCarryforwardTaxYears', '2025');

    expect(parseProfileTaxSettingsFormData(formData)).toEqual({
      code: 'INVALID_TAX_CAPITAL_LOSS_CARRYFORWARD_TAX_YEAR',
      ok: false,
    });
  });

  it('rejects invalid capital loss carryforward amounts', () => {
    const formData = new FormData();
    formData.set('taxCapitalLossCarryforwardAmount', '-10.00');

    expect(parseProfileTaxSettingsFormData(formData)).toEqual({
      code: 'INVALID_TAX_CAPITAL_LOSS_CARRYFORWARD',
      ok: false,
    });
  });

  it('rejects capital loss carryforwards without a tax year', () => {
    const formData = new FormData();
    formData.set('taxCapitalLossCarryforwardAmount', '300.00');

    expect(parseProfileTaxSettingsFormData(formData)).toEqual({
      code: 'INVALID_TAX_CAPITAL_LOSS_CARRYFORWARD_TAX_YEAR',
      ok: false,
    });
  });

  it('rejects capital loss carryforward tax years without an amount', () => {
    const formData = new FormData();
    formData.set('taxCapitalLossCarryforwardTaxYear', '2025');

    expect(parseProfileTaxSettingsFormData(formData)).toEqual({
      code: 'INVALID_TAX_CAPITAL_LOSS_CARRYFORWARD_TAX_YEAR',
      ok: false,
    });
  });
});
