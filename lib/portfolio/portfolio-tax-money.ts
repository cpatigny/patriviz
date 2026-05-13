/**
 * @fileoverview Money and tax-rate helpers shared by portfolio tax estimates.
 */

/**
 * Converts the decimal money string used by persisted portfolio records to
 * internal cents.
 *
 * @param amount Decimal money amount, such as `123.45` or `-10`.
 * @returns Amount expressed in cents.
 */
export function moneyAmountToCents(amount: string): number {
  const normalizedAmount = amount.trim();
  const isNegative = normalizedAmount.startsWith('-');
  const absoluteAmount = isNegative
    ? normalizedAmount.slice(1)
    : normalizedAmount;
  const [wholePart = '0', decimalPart = ''] = absoluteAmount.split('.');
  const cents =
    Number(wholePart) * 100 + Number((decimalPart + '00').slice(0, 2));

  return isNegative ? -cents : cents;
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
  return Math.round(Number(quantity) * Number(unitPrice) * 100);
}

/**
 * Formats internal cents as the decimal money string used by UI formatters.
 *
 * @param cents Internal cent amount.
 * @returns Decimal money string with two decimals.
 */
export function centsToMoneyAmount(cents: number): string {
  const sign = cents < 0 ? '-' : '';
  const absoluteValue = Math.abs(cents);
  const wholePart = Math.floor(absoluteValue / 100);
  const decimalPart = String(absoluteValue % 100).padStart(2, '0');

  return `${sign}${wholePart}.${decimalPart}`;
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
