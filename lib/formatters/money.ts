/**
 * @fileoverview Server-safe money and date formatters shared by chart UI and
 * server-rendered portfolio summaries.
 */

/**
 * Formats a money amount with the requested account currency.
 *
 * @param amount Decimal string or number to format.
 * @param currency ISO currency code.
 * @returns Localized currency amount.
 */
export function formatMoneyCurrency(amount: number | string, currency: string) {
  return new Intl.NumberFormat('fr-FR', {
    currency,
    style: 'currency',
  }).format(Number(amount));
}

/**
 * Formats a signed money amount with an explicit plus or minus sign.
 *
 * @param amount Signed numeric amount.
 * @param currency ISO currency code.
 * @returns Localized signed currency amount.
 */
export function formatSignedMoneyCurrency(amount: number, currency: string) {
  if (amount === 0) {
    return formatMoneyCurrency('0.00', currency);
  }

  const formattedAmount = formatMoneyCurrency(
    Math.abs(amount).toFixed(2),
    currency,
  );

  return amount > 0 ? `+${formattedAmount}` : `-${formattedAmount}`;
}

/**
 * Formats a compact money amount for chart axes.
 *
 * @param value Numeric money value.
 * @param currency ISO currency code.
 * @returns Localized compact currency amount.
 */
export function formatCompactMoneyCurrency(value: number, currency: string) {
  return new Intl.NumberFormat('fr-FR', {
    compactDisplay: 'short',
    currency,
    maximumFractionDigits: 1,
    notation: 'compact',
    style: 'currency',
  }).format(value);
}

/**
 * Formats a dated chart tick with compact French day/month/year display.
 *
 * @param timestamp UTC timestamp in milliseconds.
 * @returns Localized day/month/two-digit-year label.
 */
export function formatCompactUtcDate(timestamp: number) {
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    timeZone: 'UTC',
  }).format(new Date(timestamp));
}

/**
 * Formats a full UTC date for chart headings and tooltips.
 *
 * @param value Date to format.
 * @returns Localized day/month/year label.
 */
export function formatFullUtcDate(value: Date) {
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(value);
}

/**
 * Formats a UTC month heading.
 *
 * @param date Date from the target month.
 * @returns Localized month/year display text.
 */
export function formatUtcMonthYear(date: Date) {
  return new Intl.DateTimeFormat('fr-FR', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

/**
 * Formats a quantity while preserving useful precision for fractional assets.
 *
 * @param quantity Decimal quantity string.
 * @returns Localized quantity display text.
 */
export function formatPortfolioQuantity(quantity: string) {
  return new Intl.NumberFormat('fr-FR', {
    maximumFractionDigits: 8,
  }).format(Number(quantity));
}
