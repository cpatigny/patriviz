import {
  calculatePortfolioCorporateActionQuantity,
  getPortfolioCorporateActionQuantityDifference,
} from './portfolio-corporate-action-math';

describe('portfolio corporate action quantity math', () => {
  it.each([
    ['10.00000000', 2, 1, '20.00000000'],
    ['10.00000000', 3, 2, '15.00000000'],
    ['10.00000000', 1, 10, '1.00000000'],
    ['1.00000000', 1, 3, '0.33333333'],
  ])(
    'calculates %s × %d/%d as %s',
    (before, numerator, denominator, expected) => {
      expect(
        calculatePortfolioCorporateActionQuantity(
          before,
          numerator,
          denominator,
        ),
      ).toBe(expected);
    },
  );

  it('applies ROUND_HALF_UP at the storage boundary', () => {
    expect(calculatePortfolioCorporateActionQuantity('0.00000001', 1, 2)).toBe(
      '0.00000001',
    );
    expect(calculatePortfolioCorporateActionQuantity('0.00000001', 1, 3)).toBe(
      '0.00000000',
    );
  });

  it.each([
    ['0.0000000099999998', 1, 2, '0.00000000'],
    ['0.0000000100000000', 1, 2, '0.00000001'],
    ['0.0000000100000002', 1, 2, '0.00000001'],
  ])(
    'rounds %s × %d/%d around the exact half-unit boundary',
    (before, numerator, denominator, expected) => {
      expect(
        calculatePortfolioCorporateActionQuantity(
          before,
          numerator,
          denominator,
        ),
      ).toBe(expected);
    },
  );

  it('does not lose precision for quantities above Number.MAX_SAFE_INTEGER', () => {
    expect(
      calculatePortfolioCorporateActionQuantity(
        '9007199254740993.00000000',
        3,
        2,
      ),
    ).toBe('13510798882111489.50000000');
  });

  it('compares only normalized quantities', () => {
    expect(
      getPortfolioCorporateActionQuantityDifference('0.33333333', '0.33333333'),
    ).toEqual({ kind: 'EXACT', quantity: '0.00000000' });
  });

  it('distinguishes missing units from unexplained increases', () => {
    expect(
      getPortfolioCorporateActionQuantityDifference('3.33333333', '3.00000000'),
    ).toEqual({ kind: 'MISSING', quantity: '0.33333333' });
    expect(
      getPortfolioCorporateActionQuantityDifference('3.00000000', '4.00000000'),
    ).toEqual({ kind: 'UNEXPLAINED_INCREASE', quantity: '1.00000000' });
  });
});
