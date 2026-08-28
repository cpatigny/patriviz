/**
 * @fileoverview Exact quantity arithmetic and diagnostics for splits and
 * reverse splits. The ratio convention is always after = before * numerator /
 * denominator.
 */

import {
  decimalStringToScaledBigInt,
  scaledBigIntToDecimalString,
} from './money';

export const PORTFOLIO_QUANTITY_SCALE = 8;

export type PortfolioCorporateActionQuantityDifference =
  | { kind: 'EXACT'; quantity: '0.00000000' }
  | { kind: 'MISSING'; quantity: string }
  | { kind: 'UNEXPLAINED_INCREASE'; quantity: string };

/**
 * Calculates a split result exactly, then normalizes it to eight decimals with
 * ROUND_HALF_UP. Comparisons must use this normalized result.
 *
 * @param quantityBefore Quantity held before the action.
 * @param numerator Ratio numerator in after = before * numerator / denominator.
 * @param denominator Strictly positive ratio denominator.
 * @returns Normalized quantity with exactly eight decimal places.
 * @throws When the ratio is not strictly positive.
 */
export function calculatePortfolioCorporateActionQuantity(
  quantityBefore: string,
  numerator: number,
  denominator: number,
) {
  if (!Number.isSafeInteger(numerator) || numerator <= 0) {
    throw new Error(
      'The corporate-action numerator must be a positive integer.',
    );
  }

  if (!Number.isSafeInteger(denominator) || denominator <= 0) {
    throw new Error(
      'The corporate-action denominator must be a positive integer.',
    );
  }

  const scaledBefore = decimalStringToScaledBigInt(
    quantityBefore,
    PORTFOLIO_QUANTITY_SCALE,
  );
  const dividend = scaledBefore * BigInt(numerator);
  const divisor = BigInt(denominator);
  const quotient = dividend / divisor;
  const remainder = dividend % divisor;
  const rounded =
    remainder * BigInt(2) >= divisor ? quotient + BigInt(1) : quotient;

  return scaledBigIntToDecimalString(rounded, PORTFOLIO_QUANTITY_SCALE);
}

/**
 * Compares a reported result with the already normalized theoretical result.
 *
 * @param theoreticalQuantity ROUND_HALF_UP normalized theoretical quantity.
 * @param resultingQuantity Persisted or submitted final quantity.
 * @returns Exact, missing-fraction, or unexplained-increase diagnostic.
 */
export function getPortfolioCorporateActionQuantityDifference(
  theoreticalQuantity: string,
  resultingQuantity: string,
): PortfolioCorporateActionQuantityDifference {
  const theoretical = decimalStringToScaledBigInt(
    theoreticalQuantity,
    PORTFOLIO_QUANTITY_SCALE,
  );
  const resulting = decimalStringToScaledBigInt(
    resultingQuantity,
    PORTFOLIO_QUANTITY_SCALE,
  );

  if (theoretical === resulting) {
    return { kind: 'EXACT', quantity: '0.00000000' };
  }

  if (resulting < theoretical) {
    return {
      kind: 'MISSING',
      quantity: scaledBigIntToDecimalString(
        theoretical - resulting,
        PORTFOLIO_QUANTITY_SCALE,
      ),
    };
  }

  return {
    kind: 'UNEXPLAINED_INCREASE',
    quantity: scaledBigIntToDecimalString(
      resulting - theoretical,
      PORTFOLIO_QUANTITY_SCALE,
    ),
  };
}
