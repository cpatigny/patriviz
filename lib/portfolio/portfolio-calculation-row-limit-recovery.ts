/**
 * @fileoverview Shared recovery for bounded portfolio calculation reads.
 */

import { writeServerLog } from '@/lib/observability/server-logger';

import { PortfolioCalculationRowLimitExceededError } from './portfolio-calculation-row-limit';

/**
 * Converts an over-limit calculation read into an empty calculation input while
 * preserving unexpected failures.
 *
 * @param input Promise for rows used only by derived portfolio calculations.
 * @param context Stable caller label for server diagnostics.
 * @returns The resolved rows, or an empty array when the configured row limit is exceeded.
 */
export async function recoverPortfolioCalculationRows<T>(
  input: Promise<T[]>,
  context: string,
): Promise<T[]> {
  try {
    return await input;
  } catch (error) {
    if (!(error instanceof PortfolioCalculationRowLimitExceededError)) {
      throw error;
    }

    writeServerLog({
      event: 'portfolio_calculation.row_limit_recovered',
      fields: {
        context,
        limit: error.limit,
        scope: error.scope,
      },
      level: 'warn',
    });

    return [];
  }
}
