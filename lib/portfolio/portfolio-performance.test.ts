import { describe, expect, it } from '@jest/globals';

import { calculatePortfolioEstimatedGainLoss } from './portfolio-performance';

describe('portfolio performance', () => {
  it('derives estimated gain from current value and net contributions', () => {
    expect(calculatePortfolioEstimatedGainLoss('12500.00', '10000.00')).toEqual(
      {
        amount: '2500.00',
        rate: 0.25,
      },
    );
  });

  it('derives estimated loss from current value and net contributions', () => {
    expect(calculatePortfolioEstimatedGainLoss('8500.00', '10000.00')).toEqual({
      amount: '-1500.00',
      rate: -0.15,
    });
  });

  it('omits the rate when net contributions are not positive', () => {
    expect(calculatePortfolioEstimatedGainLoss('500.00', '0.00')).toEqual({
      amount: '500.00',
      rate: null,
    });
  });

  it('returns no result when current value is unavailable', () => {
    expect(calculatePortfolioEstimatedGainLoss(null, '1000.00')).toBeNull();
  });
});
