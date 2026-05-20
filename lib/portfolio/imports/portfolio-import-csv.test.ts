import { describe, expect, it } from '@jest/globals';

import {
  normalizePortfolioImportCsvDate,
  normalizePortfolioImportCsvPositiveMoney,
  normalizePortfolioImportCurrency,
  normalizePortfolioImportOptionalPositiveDecimal,
  parsePortfolioImportCsvRecords,
  readPortfolioImportCsvValue,
} from './portfolio-import-csv';

describe('portfolio import CSV helpers', () => {
  it('parses strict semicolon CSV records with accent-tolerant headers', () => {
    const [record] = parsePortfolioImportCsvRecords(
      'Date;Quantité;Valeur\n15/05/2026;2,5;100,50',
    );

    expect(record).toBeDefined();
    expect(readPortfolioImportCsvValue(record!, 'quantite')).toBe('2,5');
    expect(readPortfolioImportCsvValue(record!, 'valeur')).toBe('100,50');
  });

  it('normalizes ISO and French dates', () => {
    expect(normalizePortfolioImportCsvDate('2026-05-15')).toBe('2026-05-15');
    expect(normalizePortfolioImportCsvDate('15/05/2026')).toBe('2026-05-15');
    expect(normalizePortfolioImportCsvDate('31/02/2026')).toBeNull();
  });

  it('accepts comma or dot decimals but rejects signs and thousands', () => {
    expect(normalizePortfolioImportCsvPositiveMoney('100,5')).toBe('100.50');
    expect(normalizePortfolioImportCsvPositiveMoney('100.50')).toBe('100.50');
    expect(normalizePortfolioImportCsvPositiveMoney('-100.00')).toBeNull();
    expect(normalizePortfolioImportCsvPositiveMoney('1 000,00')).toBeNull();
  });

  it('normalizes optional positive decimals with fixed precision', () => {
    expect(normalizePortfolioImportOptionalPositiveDecimal('2,5')).toBe(
      '2.50000000',
    );
    expect(normalizePortfolioImportOptionalPositiveDecimal('')).toBeNull();
    expect(normalizePortfolioImportOptionalPositiveDecimal('0')).toBe(
      'INVALID',
    );
  });

  it('requires the imported currency to match the account currency', () => {
    expect(normalizePortfolioImportCurrency('eur', 'EUR')).toBe('EUR');
    expect(normalizePortfolioImportCurrency('USD', 'EUR')).toBeNull();
  });
});
