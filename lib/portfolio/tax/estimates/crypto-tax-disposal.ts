/**
 * @fileoverview Shared validation helpers for French crypto disposal inputs.
 */

export type FrenchCryptoDisposalTaxableGainInput = {
  disposalFeeCents?: number;
  disposalProceedsCents: number;
  globalAcquisitionCostCents: number;
  globalPortfolioValueBeforeDisposalCents: number;
};

/**
 * Machine-readable reason why a French crypto disposal cannot be calculated
 * from the available portfolio-wide taxable event inputs.
 */
export type FrenchCryptoDisposalMissingInput =
  | 'disposalFeeCents'
  | 'disposalFeeWithinProceeds'
  | 'disposalProceedsCents'
  | 'disposalProceedsWithinPortfolioValue'
  | 'globalAcquisitionCostCents'
  | 'globalPortfolioValueBeforeDisposalCents';

/**
 * Computes net proceeds for a French crypto disposal after direct disposal
 * fees.
 *
 * @param input Gross disposal proceeds and optional direct fees, in cents.
 * @returns Net disposal proceeds clamped to zero.
 */
export function getNetFrenchCryptoDisposalProceedsCents(
  input: Pick<
    FrenchCryptoDisposalTaxableGainInput,
    'disposalFeeCents' | 'disposalProceedsCents'
  >,
) {
  return Math.max(
    0,
    input.disposalProceedsCents - (input.disposalFeeCents ?? 0),
  );
}

/**
 * Lists missing or incoherent inputs that prevent a French crypto disposal
 * taxable gain calculation.
 *
 * @param input Disposal proceeds and global portfolio context, in cents.
 * @returns Stable machine-readable missing input keys.
 */
export function getFrenchCryptoDisposalMissingInputs(
  input: FrenchCryptoDisposalTaxableGainInput,
): FrenchCryptoDisposalMissingInput[] {
  const rawNetDisposalProceedsCents =
    input.disposalProceedsCents - (input.disposalFeeCents ?? 0);

  return [
    input.disposalProceedsCents > 0 ? null : 'disposalProceedsCents',
    input.globalAcquisitionCostCents >= 0 ? null : 'globalAcquisitionCostCents',
    input.globalPortfolioValueBeforeDisposalCents > 0
      ? null
      : 'globalPortfolioValueBeforeDisposalCents',
    (input.disposalFeeCents ?? 0) >= 0 ? null : 'disposalFeeCents',
    input.globalPortfolioValueBeforeDisposalCents > 0 &&
    rawNetDisposalProceedsCents > input.globalPortfolioValueBeforeDisposalCents
      ? 'disposalProceedsWithinPortfolioValue'
      : null,
    (input.disposalFeeCents ?? 0) > input.disposalProceedsCents
      ? 'disposalFeeWithinProceeds'
      : null,
  ].filter(
    (missingInput): missingInput is FrenchCryptoDisposalMissingInput =>
      missingInput !== null,
  );
}
