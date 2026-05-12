import { describe, expect, it } from '@jest/globals';

import { getCryptoDisposalImportValidationError } from './crypto-tax-import-validation';

describe('crypto tax import validation', () => {
  it('accepts disposal imports with missing optional global values', () => {
    expect(
      getCryptoDisposalImportValidationError({
        disposalFeeCents: 600,
        disposalProceedsCents: 90_000,
        globalAcquisitionCostCents: null,
        globalPortfolioValueBeforeDisposalCents: null,
      }),
    ).toBeNull();
  });

  it('rejects disposal imports when fees exceed proceeds', () => {
    expect(
      getCryptoDisposalImportValidationError({
        disposalFeeCents: 12_000,
        disposalProceedsCents: 10_000,
        globalAcquisitionCostCents: 580_000,
        globalPortfolioValueBeforeDisposalCents: 760_000,
      }),
    ).toBe(
      'Cession crypto invalide : les frais ne peuvent pas dépasser le montant de cession.',
    );
  });

  it('rejects disposal imports when net proceeds exceed portfolio value', () => {
    expect(
      getCryptoDisposalImportValidationError({
        disposalFeeCents: 10_000,
        disposalProceedsCents: 120_000,
        globalAcquisitionCostCents: 580_000,
        globalPortfolioValueBeforeDisposalCents: 100_000,
      }),
    ).toBe(
      'Cession crypto invalide : le montant net cédé ne peut pas dépasser la valeur du portefeuille avant cession.',
    );
  });
});
