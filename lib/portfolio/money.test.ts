import { describe, expect, it } from '@jest/globals';

import {
  addMoneyAmounts,
  decimalProductToSafeNumberCents,
  decimalStringToScaledBigInt,
  minorUnitsToMoneyAmount,
  moneyAmountToMinorUnits,
  subtractMoneyAmounts,
  sumMoneyAmounts,
} from './money';

describe('portfolio money helpers', () => {
  it('converts money strings to exact cents', () => {
    expect(moneyAmountToMinorUnits('123.45')).toBe(BigInt(12345));
    expect(moneyAmountToMinorUnits('-10.07')).toBe(BigInt(-1007));
    expect(minorUnitsToMoneyAmount(BigInt(-1007))).toBe('-10.07');
  });

  it('adds and subtracts money strings exactly', () => {
    expect(addMoneyAmounts('90071992547409.91', '0.01')).toBe(
      '90071992547409.92',
    );
    expect(subtractMoneyAmounts('10.00', '0.01')).toBe('9.99');
    expect(sumMoneyAmounts(['1.10', '2.20', '-0.30'])).toBe('3.00');
  });

  it('multiplies decimal values without binary floating-point drift', () => {
    expect(decimalProductToSafeNumberCents('0.29', '0.29')).toBe(8);
    expect(decimalProductToSafeNumberCents('3.33333333', '10.00')).toBe(3333);
  });

  it('preserves fixed-scale decimal quantities', () => {
    expect(decimalStringToScaledBigInt('1.23', 8)).toBe(BigInt(123000000));
  });
});
