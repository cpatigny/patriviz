import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { PORTFOLIO_SAFETY_CAPS } from '@/lib/billing/portfolio-safety-caps';
import { PORTFOLIO_CALCULATION_ROW_LIMITS } from '@/lib/constants/portfolio';
const writeServerLogMock = jest.fn();

jest.mock('@/lib/observability/server-logger', () => ({
  writeServerLog: writeServerLogMock,
}));

describe('recoverPortfolioCalculationRows', () => {
  it('can calculate every allowed transaction and snapshot even on a single account', () => {
    const limits = PORTFOLIO_CALCULATION_ROW_LIMITS;
    expect(
      Math.min(limits.accountTransactions, limits.profileTransactions),
    ).toBeGreaterThanOrEqual(PORTFOLIO_SAFETY_CAPS.transactions);
    expect(
      Math.min(
        limits.accountValuationSnapshots,
        limits.profileValuationSnapshots,
      ),
    ).toBeGreaterThanOrEqual(PORTFOLIO_SAFETY_CAPS.valuations);
  });
  beforeEach(() => {
    writeServerLogMock.mockReset();
  });

  it('returns rows when the calculation read is within the supported limit', async () => {
    const { recoverPortfolioCalculationRows } =
      await import('./portfolio-calculation-row-limit-recovery');

    await expect(
      recoverPortfolioCalculationRows(
        Promise.resolve([{ id: 'row-1' }]),
        'test',
      ),
    ).resolves.toEqual([{ id: 'row-1' }]);
    expect(writeServerLogMock).not.toHaveBeenCalled();
  });

  it('logs and propagates row-limit failures without producing false totals', async () => {
    const { recoverPortfolioCalculationRows } =
      await import('./portfolio-calculation-row-limit-recovery');
    const { PortfolioCalculationRowLimitExceededError } =
      await import('./portfolio-calculation-row-limit');

    await expect(
      recoverPortfolioCalculationRows(
        Promise.reject(
          new PortfolioCalculationRowLimitExceededError(
            'profileTransactions',
            20_000,
          ),
        ),
        'dashboard.transactions',
      ),
    ).rejects.toBeInstanceOf(PortfolioCalculationRowLimitExceededError);
    expect(writeServerLogMock).toHaveBeenCalledWith({
      event: 'portfolio_calculation.row_limit_exceeded',
      fields: {
        context: 'dashboard.transactions',
        limit: 20_000,
        scope: 'profileTransactions',
      },
      level: 'warn',
    });
  });

  it('preserves unexpected calculation failures', async () => {
    const { recoverPortfolioCalculationRows } =
      await import('./portfolio-calculation-row-limit-recovery');
    const error = new Error('database unavailable');

    await expect(
      recoverPortfolioCalculationRows(Promise.reject(error), 'test'),
    ).rejects.toBe(error);
  });
});
