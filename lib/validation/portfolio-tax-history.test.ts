import { describe, expect, it } from '@jest/globals';

import {
  CREATE_PORTFOLIO_TAX_HISTORY_FORM_ERRORS,
  parseCreatePortfolioTaxHistoryFormData,
  parseDeletePortfolioTaxHistoryFormData,
  parseUpdatePortfolioTaxHistoryFormData,
} from './portfolio-tax-history';

describe('portfolio tax history validation', () => {
  it('normalizes a valid security acquisition correction', () => {
    const formData = new FormData();

    formData.set('accountId', 'account-1');
    formData.set('kind', 'SECURITY_ACQUISITION');
    formData.set('acquiredAt', '2026-05-10');
    formData.set('portfolioPositionId', 'position-1');
    formData.set('costBasisAmount', '1000.50');
    formData.set('feeAmount', '12.50');
    formData.set('globalAcquisitionCostAmount', '25000.00');
    formData.set('globalPortfolioValueBeforeDisposalAmount', '30000.00');
    formData.set('quantity', '10.12345678');
    formData.set('productType', 'SECURITY');
    formData.set('taxRegime', 'CAPITAL_GAINS');

    expect(parseCreatePortfolioTaxHistoryFormData(formData)).toEqual({
      data: expect.objectContaining({
        accountId: 'account-1',
        acquiredAt: new Date('2026-05-10T00:00:00.000Z'),
        costBasisAmount: '1000.50',
        feeAmount: '12.50',
        globalAcquisitionCostAmount: '25000.00',
        globalPortfolioValueBeforeDisposalAmount: '30000.00',
        kind: 'SECURITY_ACQUISITION',
        portfolioPositionId: 'position-1',
        productType: 'SECURITY',
        quantity: '10.12345678',
        taxRegime: 'CAPITAL_GAINS',
      }),
      ok: true,
    });
  });

  it('requires the amount field matching the selected tax history kind', () => {
    const formData = new FormData();

    formData.set('accountId', 'account-1');
    formData.set('kind', 'LIFE_INSURANCE_PRODUCT');
    formData.set('acquiredAt', '2026-05-10');
    formData.set('amount', '1000.00');

    expect(parseCreatePortfolioTaxHistoryFormData(formData)).toEqual({
      code: CREATE_PORTFOLIO_TAX_HISTORY_FORM_ERRORS.missingRequiredAmount,
      ok: false,
    });
  });

  it('requires availability date for employee savings payments', () => {
    const formData = new FormData();

    formData.set('accountId', 'account-1');
    formData.set('kind', 'EMPLOYEE_SAVINGS_PAYMENT');
    formData.set('acquiredAt', '2026-05-10');
    formData.set('amount', '1000.00');

    expect(parseCreatePortfolioTaxHistoryFormData(formData)).toEqual({
      code: CREATE_PORTFOLIO_TAX_HISTORY_FORM_ERRORS.missingRequiredDate,
      ok: false,
    });

    formData.set('availableAt', '2031-05-10');

    expect(parseCreatePortfolioTaxHistoryFormData(formData)).toEqual({
      data: expect.objectContaining({
        availableAt: new Date('2031-05-10T00:00:00.000Z'),
        kind: 'EMPLOYEE_SAVINGS_PAYMENT',
      }),
      ok: true,
    });
  });

  it.each([
    ['SECURITY_ACQUISITION', 'costBasisAmount'],
    ['LIFE_INSURANCE_PRODUCT', 'taxableProductAmount'],
    [
      'LIFE_INSURANCE_SOCIAL_CONTRIBUTIONS_PAID',
      'socialContributionsPaidAmount',
    ],
    ['EMPLOYEE_SAVINGS_PAYMENT', 'amount'],
  ])(
    'rejects zero required money value for %s manual fiscal history',
    (kind, fieldName) => {
      const formData = new FormData();

      formData.set('accountId', 'account-1');
      formData.set('kind', kind);
      formData.set('acquiredAt', '2026-05-10');
      formData.set(fieldName, '0.00');

      if (kind === 'EMPLOYEE_SAVINGS_PAYMENT') {
        formData.set('availableAt', '2031-05-10');
      }

      expect(parseCreatePortfolioTaxHistoryFormData(formData)).toEqual({
        code: CREATE_PORTFOLIO_TAX_HISTORY_FORM_ERRORS.invalidAmount,
        ok: false,
      });
    },
  );

  it.each([
    ['quantity', '0'],
    ['unitPrice', '0'],
  ])('rejects zero %s on manual fiscal history', (fieldName, value) => {
    const formData = new FormData();

    formData.set('accountId', 'account-1');
    formData.set('kind', 'SECURITY_ACQUISITION');
    formData.set('acquiredAt', '2026-05-10');
    formData.set('costBasisAmount', '1000.00');
    formData.set(fieldName, value);

    expect(parseCreatePortfolioTaxHistoryFormData(formData)).toEqual({
      code: CREATE_PORTFOLIO_TAX_HISTORY_FORM_ERRORS.invalidQuantity,
      ok: false,
    });
  });

  it('rejects invalid dates and quantities', () => {
    const invalidDateFormData = new FormData();

    invalidDateFormData.set('accountId', 'account-1');
    invalidDateFormData.set('kind', 'CRYPTO_ACQUISITION');
    invalidDateFormData.set('acquiredAt', '10/05/2026');
    invalidDateFormData.set('costBasisAmount', '1000.00');

    expect(parseCreatePortfolioTaxHistoryFormData(invalidDateFormData)).toEqual(
      {
        code: CREATE_PORTFOLIO_TAX_HISTORY_FORM_ERRORS.invalidDate,
        ok: false,
      },
    );

    invalidDateFormData.set('acquiredAt', '2026-02-31');

    expect(parseCreatePortfolioTaxHistoryFormData(invalidDateFormData)).toEqual(
      {
        code: CREATE_PORTFOLIO_TAX_HISTORY_FORM_ERRORS.invalidDate,
        ok: false,
      },
    );

    const invalidQuantityFormData = new FormData();

    invalidQuantityFormData.set('accountId', 'account-1');
    invalidQuantityFormData.set('kind', 'CRYPTO_ACQUISITION');
    invalidQuantityFormData.set('acquiredAt', '2026-05-10');
    invalidQuantityFormData.set('costBasisAmount', '1000.00');
    invalidQuantityFormData.set('quantity', '0.123456789');

    expect(
      parseCreatePortfolioTaxHistoryFormData(invalidQuantityFormData),
    ).toEqual({
      code: CREATE_PORTFOLIO_TAX_HISTORY_FORM_ERRORS.invalidQuantity,
      ok: false,
    });
  });

  it('normalizes delete payloads', () => {
    const formData = new FormData();

    formData.set('accountId', 'account-1');
    formData.set('taxLotId', 'tax-lot-1');

    expect(parseDeletePortfolioTaxHistoryFormData(formData)).toEqual({
      data: {
        accountId: 'account-1',
        taxLotId: 'tax-lot-1',
      },
      ok: true,
    });
  });

  it('normalizes update payloads with the tax history id', () => {
    const formData = new FormData();

    formData.set('accountId', 'account-1');
    formData.set('taxLotId', 'tax-lot-1');
    formData.set('kind', 'LIFE_INSURANCE_PRODUCT');
    formData.set('acquiredAt', '2026-05-10');
    formData.set('taxableProductAmount', '450.25');
    formData.set('notes', 'Relevé assureur corrigé');

    expect(parseUpdatePortfolioTaxHistoryFormData(formData)).toEqual({
      data: expect.objectContaining({
        accountId: 'account-1',
        kind: 'LIFE_INSURANCE_PRODUCT',
        notes: 'Relevé assureur corrigé',
        taxLotId: 'tax-lot-1',
        taxableProductAmount: '450.25',
      }),
      ok: true,
    });
  });
});
