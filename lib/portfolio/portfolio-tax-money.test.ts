import { describe, expect, it } from '@jest/globals';

import {
  applyTaxRate,
  centsToMoneyAmount,
  clampNonNegativeCents,
  clampPositiveTaxableGain,
  decimalProductToCents,
  moneyAmountToCents,
  subtractAlreadyPaidTax,
} from './portfolio-tax-money';

describe('portfolio tax money helpers', () => {
  it('converts persisted decimal money amounts to cents', () => {
    expect(moneyAmountToCents('123.45')).toBe(12345);
    expect(moneyAmountToCents('123')).toBe(12300);
    expect(moneyAmountToCents('0.5')).toBe(50);
    expect(moneyAmountToCents('-10.07')).toBe(-1007);
  });

  it('formats cents back to persisted decimal money amounts', () => {
    expect(centsToMoneyAmount(12345)).toBe('123.45');
    expect(centsToMoneyAmount(12300)).toBe('123.00');
    expect(centsToMoneyAmount(-1007)).toBe('-10.07');
  });

  it('converts quantity and unit price products to cents', () => {
    expect(decimalProductToCents('10', '123.45')).toBe(123450);
    expect(decimalProductToCents('0.025', '40000.00')).toBe(100000);
    expect(decimalProductToCents('3.33333333', '10.00')).toBe(3333);
  });

  it('rounds tax rates to the nearest cent', () => {
    expect(applyTaxRate(10000, 0.314)).toBe(3140);
    expect(applyTaxRate(101, 0.186)).toBe(19);
    expect(applyTaxRate(100, undefined)).toBe(0);
  });

  it('clamps taxable gains and already-paid tax at zero', () => {
    expect(clampNonNegativeCents(1)).toBe(1);
    expect(clampNonNegativeCents(0)).toBe(0);
    expect(clampNonNegativeCents(-1)).toBe(0);
    expect(clampPositiveTaxableGain(1)).toBe(1);
    expect(clampPositiveTaxableGain(0)).toBe(0);
    expect(clampPositiveTaxableGain(-1)).toBe(0);
    expect(subtractAlreadyPaidTax(1000, 250)).toBe(750);
    expect(subtractAlreadyPaidTax(1000, 1200)).toBe(0);
  });
});
