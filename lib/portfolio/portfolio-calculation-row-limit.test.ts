import {
  assertPortfolioCalculationRowsWithinLimit,
  getPortfolioCalculationRowProbeLimit,
  PortfolioCalculationRowLimitExceededError,
} from './portfolio-calculation-row-limit';

describe('portfolio calculation row limits', () => {
  it('uses one extra row to probe over-limit histories', () => {
    expect(getPortfolioCalculationRowProbeLimit(20_000)).toBe(20_001);
  });

  it('accepts histories at the configured limit', () => {
    const rows = [{ id: 'row-1' }, { id: 'row-2' }];

    expect(
      assertPortfolioCalculationRowsWithinLimit(rows, 'accountTransactions', 2),
    ).toBe(rows);
  });

  it('throws a typed error when a probe detects more rows than supported', () => {
    expect(() =>
      assertPortfolioCalculationRowsWithinLimit(
        [{ id: 'row-1' }, { id: 'row-2' }, { id: 'row-3' }],
        'accountTransactions',
        2,
      ),
    ).toThrow(PortfolioCalculationRowLimitExceededError);
  });
});
