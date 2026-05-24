/**
 * @fileoverview Display formatting helpers for portfolio tax estimates.
 */

const TAX_RATE_FORMATTER = new Intl.NumberFormat('fr-FR', {
  maximumFractionDigits: 1,
  minimumFractionDigits: 0,
  style: 'percent',
});

const TAX_ALLOWANCE_FORMATTER = new Intl.NumberFormat('fr-FR', {
  currency: 'EUR',
  maximumFractionDigits: 0,
  minimumFractionDigits: 0,
  style: 'currency',
});

/**
 * Formats a tax rate for rule labels and calculation explanations.
 *
 * @param rate Decimal rate, or undefined when configured by the tax rule.
 * @returns Localized rate text.
 */
export function formatTaxRate(rate: number | undefined) {
  if (typeof rate !== 'number') {
    return 'un taux configuré';
  }

  return TAX_RATE_FORMATTER.format(rate);
}

/**
 * Formats an allowance amount for rule labels and calculation explanations.
 *
 * @param allowanceCents Allowance in cents, or undefined when configured by the
 * tax rule.
 * @returns Localized allowance text.
 */
export function formatTaxAllowance(allowanceCents: number | undefined) {
  if (typeof allowanceCents !== 'number') {
    return 'un abattement configuré';
  }

  return TAX_ALLOWANCE_FORMATTER.format(allowanceCents / 100);
}
