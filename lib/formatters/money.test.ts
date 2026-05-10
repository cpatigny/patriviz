import {
  formatCompactUtcDate,
  formatFullUtcDate,
  formatMoneyCurrency,
  formatPortfolioQuantity,
  formatSignedMoneyCurrency,
  formatUtcMonthYear,
} from './money';

describe('money and portfolio formatters', () => {
  it('formats money, signed money, and quantities for France', () => {
    expect(formatMoneyCurrency('168486.00', 'EUR')).toBe('168 486,00 €');
    expect(formatSignedMoneyCurrency(42.5, 'EUR')).toBe('+42,50 €');
    expect(formatSignedMoneyCurrency(-42.5, 'EUR')).toBe('-42,50 €');
    expect(formatPortfolioQuantity('2.50000000')).toBe('2,5');
  });

  it('formats UTC dates consistently', () => {
    const date = new Date('2026-05-06T23:00:00.000Z');

    expect(formatFullUtcDate(date)).toBe('06/05/2026');
    expect(formatCompactUtcDate(date.getTime())).toBe('06/05/26');
    expect(formatUtcMonthYear(date)).toBe('mai 2026');
  });
});
