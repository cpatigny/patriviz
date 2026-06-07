import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const writeServerLogMock = jest.fn();

jest.mock('@/lib/observability/server-logger', () => ({
  writeServerLog: writeServerLogMock,
}));

describe('recoverPortfolioCalculationRows', () => {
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

  it('logs and returns an empty input for row-limit failures', async () => {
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
    ).resolves.toEqual([]);
    expect(writeServerLogMock).toHaveBeenCalledWith({
      event: 'portfolio_calculation.row_limit_recovered',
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
