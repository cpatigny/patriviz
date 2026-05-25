/**
 * @fileoverview Guards that prevent portfolio calculations from silently using
 * incomplete database histories.
 */

export class PortfolioCalculationRowLimitExceededError extends Error {
  constructor(
    public readonly scope: string,
    public readonly limit: number,
  ) {
    super(`Portfolio calculation row limit exceeded for ${scope}.`);
    this.name = 'PortfolioCalculationRowLimitExceededError';
  }
}

/**
 * Returns the bounded probe size used to distinguish "exactly at limit" from
 * "over limit" without loading an unbounded history.
 *
 * @param limit Maximum supported row count for the calculation scope.
 * @returns One more than the supported limit.
 */
export function getPortfolioCalculationRowProbeLimit(limit: number) {
  return limit + 1;
}

/**
 * Rejects over-limit calculation inputs before any financial total can be
 * computed from incomplete history.
 *
 * @param rows Rows loaded with a `limit + 1` probe.
 * @param scope Stable calculation scope name for diagnostics.
 * @param limit Maximum supported row count for the calculation scope.
 * @returns The original rows when they are within the supported limit.
 * @throws PortfolioCalculationRowLimitExceededError when the probe detects more
 * rows than the calculation supports.
 */
export function assertPortfolioCalculationRowsWithinLimit<T>(
  rows: readonly T[],
  scope: string,
  limit: number,
): readonly T[] {
  if (rows.length <= limit) {
    return rows;
  }

  throw new PortfolioCalculationRowLimitExceededError(scope, limit);
}
