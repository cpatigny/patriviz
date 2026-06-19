import { describe, expect, it } from '@jest/globals';

import { PORTFOLIO_IMPORT_KINDS } from '@/lib/constants/portfolio';

import {
  detectPortfolioImportKindFromCsvHeader,
  normalizePortfolioImportCsvDate,
  normalizePortfolioImportCsvPositiveMoney,
  normalizePortfolioImportCurrency,
  normalizePortfolioImportOptionalNonNegativeDecimal,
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

  it('normalizes optional non-negative decimals with fixed precision', () => {
    expect(normalizePortfolioImportOptionalNonNegativeDecimal('2,5')).toBe(
      '2.50000000',
    );
    expect(normalizePortfolioImportOptionalNonNegativeDecimal('0')).toBe(
      '0.00000000',
    );
    expect(normalizePortfolioImportOptionalNonNegativeDecimal('')).toBeNull();
    expect(normalizePortfolioImportOptionalNonNegativeDecimal('-1')).toBe(
      'INVALID',
    );
  });

  it('requires the imported currency to match the account currency', () => {
    expect(normalizePortfolioImportCurrency('eur', 'EUR')).toBe('EUR');
    expect(normalizePortfolioImportCurrency('USD', 'EUR')).toBeNull();
  });

  it('detects the portfolio import kind from strict Patriviz headers', () => {
    expect(
      detectPortfolioImportKindFromCsvHeader(
        'date;position_label;isin;symbol;value;currency\n2026-05-12;ETF World;FR0014003IY1;CW8;12345,67;EUR',
      ),
    ).toBe(PORTFOLIO_IMPORT_KINDS.valuationsCsv);
    expect(
      detectPortfolioImportKindFromCsvHeader(
        'position_label;asset_type;symbol;isin;fund_provider;fund_share_class;notes;scpi_share_price;scpi_withdrawal_price;bond_issuer;bond_nominal_value;bond_coupon_rate;bond_maturity_date;crypto_network;crypto_custody',
      ),
    ).toBe(PORTFOLIO_IMPORT_KINDS.positionsCsv);
    expect(
      detectPortfolioImportKindFromCsvHeader(
        'date;type;position_label;isin;symbol;quantity;unit_price;gross_amount;fees;currency;description;external_id',
      ),
    ).toBe(PORTFOLIO_IMPORT_KINDS.transactionsCsv);
  });
});
