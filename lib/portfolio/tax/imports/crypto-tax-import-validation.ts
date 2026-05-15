/**
 * @fileoverview Shared row-level validation for crypto fiscal import data.
 */

import {
  getFrenchCryptoDisposalMissingInputs,
  type FrenchCryptoDisposalTaxableGainInput,
} from '../estimates/crypto-tax-disposal';

export type CryptoDisposalImportValidationInput = {
  disposalFeeCents: number;
  disposalProceedsCents: number | null;
  globalAcquisitionCostCents: number | null;
  globalPortfolioValueBeforeDisposalCents: number | null;
};

/**
 * Returns a user-facing row error for incoherent crypto disposal import values.
 * Missing optional global values remain acceptable import facts; impossible
 * values are rejected before they can be applied to fiscal history.
 *
 * @param input Normalized crypto disposal values in cents.
 * @returns A row-level error message, or `null` when the row can be staged.
 */
export function getCryptoDisposalImportValidationError(
  input: CryptoDisposalImportValidationInput,
) {
  const missingInputs = getFrenchCryptoDisposalMissingInputs({
    disposalFeeCents: input.disposalFeeCents,
    disposalProceedsCents: input.disposalProceedsCents ?? -1,
    globalAcquisitionCostCents: input.globalAcquisitionCostCents ?? 0,
    globalPortfolioValueBeforeDisposalCents:
      input.globalPortfolioValueBeforeDisposalCents ?? -1,
  } satisfies FrenchCryptoDisposalTaxableGainInput);

  if (missingInputs.includes('disposalFeeWithinProceeds')) {
    return 'Cession crypto invalide : les frais ne peuvent pas dépasser le montant de cession.';
  }

  if (missingInputs.includes('disposalProceedsWithinPortfolioValue')) {
    return 'Cession crypto invalide : le montant net cédé ne peut pas dépasser la valeur du portefeuille avant cession.';
  }

  return null;
}
