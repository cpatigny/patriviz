/**
 * @fileoverview Money and tax-rate helpers shared by portfolio tax estimates.
 */

import {
  centsToSafeNumber,
  decimalProductToSafeNumberCents,
  minorUnitsToMoneyAmount,
  moneyAmountToMinorUnits,
} from '@/lib/portfolio/money';

/**
 * Converts the decimal money string used by persisted portfolio records to
 * internal cents.
 *
 * @param amount Decimal money amount, such as `123.45` or `-10`.
 * @returns Amount expressed in cents.
 */
export function moneyAmountToCents(amount: string): number {
  return centsToSafeNumber(moneyAmountToMinorUnits(amount));
}

/**
 * Converts a decimal quantity multiplied by a decimal unit price to cents.
 *
 * @param quantity Decimal quantity string.
 * @param unitPrice Decimal unit price string.
 * @returns Rounded product expressed in cents.
 */
export function decimalProductToCents(
  quantity: string,
  unitPrice: string,
): number {
  return decimalProductToSafeNumberCents(quantity, unitPrice);
}

/**
 * Formats internal cents as the decimal money string used by UI formatters.
 *
 * @param cents Internal cent amount.
 * @returns Decimal money string with two decimals.
 */
export function centsToMoneyAmount(cents: number): string {
  return minorUnitsToMoneyAmount(cents);
}

/**
 * Applies a tax rate to an amount and rounds to the nearest cent.
 *
 * @param valueCents Taxable amount in cents.
 * @param rate Decimal rate, for example `0.314` for 31.4%.
 * @returns Tax amount in cents.
 */
export function applyTaxRate(valueCents: number, rate?: number): number {
  return Math.round(valueCents * (rate ?? 0));
}

/**
 * Clamps an internal cent amount to zero when it is negative.
 *
 * @param valueCents Internal cent amount.
 * @returns The original amount when non-negative, otherwise zero.
 */
export function clampNonNegativeCents(valueCents: number): number {
  return Math.max(0, valueCents);
}

/**
 * Keeps only positive taxable gains.
 *
 * @param valueCents Raw gain amount.
 * @returns The gain when positive, otherwise zero.
 */
export function clampPositiveTaxableGain(valueCents: number): number {
  return clampNonNegativeCents(valueCents);
}

/**
 * Removes already-paid tax credits from a gross estimate without allowing a
 * negative tax amount.
 *
 * @param grossTaxCents Gross estimated tax amount.
 * @param alreadyPaidCents Tax or social contributions already paid.
 * @returns Net estimated tax amount, clamped at zero.
 */
export function subtractAlreadyPaidTax(
  grossTaxCents: number,
  alreadyPaidCents: number,
): number {
  return clampNonNegativeCents(grossTaxCents - alreadyPaidCents);
}
