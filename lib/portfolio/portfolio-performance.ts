/**
 * @fileoverview Pure portfolio performance helpers for dashboard analytics.
 */

/**
 * Estimated gain or loss derived from current value and net contributions.
 */
export type PortfolioEstimatedGainLossSummary = {
  amount: string;
  rate: number | null;
};

/**
 * Calculates the estimated portfolio result from current value and net
 * contributions.
 *
 * This is a contribution-adjusted result, not a strict unrealized gain/loss:
 * it includes valuation movement, dividends, fees, and realized effects already
 * reflected in the current portfolio value.
 *
 * @param currentValue Latest known total portfolio value.
 * @param netCashContributions Deposits minus withdrawals.
 * @returns Estimated result amount and rate when contributions are positive.
 */
export function calculatePortfolioEstimatedGainLoss(
  currentValue: string | null | undefined,
  netCashContributions: string,
): PortfolioEstimatedGainLossSummary | null {
  if (!currentValue) {
    return null;
  }

  const currentValueInMinorUnits = moneyAmountToMinorUnits(currentValue);
  const netContributionsInMinorUnits =
    moneyAmountToMinorUnits(netCashContributions);
  const amountInMinorUnits =
    currentValueInMinorUnits - netContributionsInMinorUnits;

  return {
    amount: minorUnitsToMoneyAmount(amountInMinorUnits),
    rate:
      netContributionsInMinorUnits > 0
        ? amountInMinorUnits / netContributionsInMinorUnits
        : null,
  };
}

function moneyAmountToMinorUnits(amount: string) {
  const normalizedAmount = amount.trim();
  const isNegative = normalizedAmount.startsWith('-');
  const absoluteAmount = isNegative
    ? normalizedAmount.slice(1)
    : normalizedAmount;
  const [wholePart = '0', decimalPart = ''] = absoluteAmount.split('.');
  const minorUnits =
    Number(wholePart) * 100 + Number((decimalPart + '00').slice(0, 2));

  return isNegative ? -minorUnits : minorUnits;
}

function minorUnitsToMoneyAmount(value: number) {
  const sign = value < 0 ? '-' : '';
  const absoluteValue = Math.abs(value);
  const wholePart = Math.floor(absoluteValue / 100);
  const decimalPart = String(absoluteValue % 100).padStart(2, '0');

  return `${sign}${wholePart}.${decimalPart}`;
}
