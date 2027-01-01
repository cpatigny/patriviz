/**
 * @fileoverview Shared recovery for bounded portfolio calculation reads.
 */

import { writeServerLog } from '@/lib/observability/server-logger';

import { PortfolioCalculationRowLimitExceededError } from './portfolio-calculation-row-limit';

/**
 * Logs over-limit calculations and lets the error boundary display an
 * unavailable state. Missing history must never be treated as an empty ledger.
 *
 * @param input Promise for rows used only by derived portfolio calculations.
 * @param context Stable caller label for server diagnostics.
 * @returns The complete rows.
 * @throws When the read fails or exceeds the supported ceiling.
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
      event: 'portfolio_calculation.row_limit_exceeded',
      fields: {
        context,
        limit: error.limit,
        scope: error.scope,
      },
      level: 'warn',
    });

    throw error;
  }
}
