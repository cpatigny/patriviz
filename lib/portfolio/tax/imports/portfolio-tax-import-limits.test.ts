import {
  countPortfolioTaxImportCsvDataRows,
  getPortfolioTaxImportCsvLimitError,
  getPortfolioTaxImportCsvSizeBytes,
  PORTFOLIO_TAX_IMPORT_LIMIT_ERROR_MESSAGE,
  PORTFOLIO_TAX_IMPORT_MAX_CSV_BYTES,
  PORTFOLIO_TAX_IMPORT_MAX_DATA_ROWS,
} from './portfolio-tax-import-limits';

describe('portfolio tax import limits', () => {
  it('counts non-empty data rows without the CSV header', () => {
    expect(
      countPortfolioTaxImportCsvDataRows(
        'date;type;montant\n2026-01-01;achat;100\n\n2026-01-02;achat;200',
      ),
    ).toBe(2);
  });

  it('rejects CSV text over the row limit', () => {
    expect(
      getPortfolioTaxImportCsvLimitError(
        createCsvWithDataRows(PORTFOLIO_TAX_IMPORT_MAX_DATA_ROWS + 1),
      ),
    ).toBe(PORTFOLIO_TAX_IMPORT_LIMIT_ERROR_MESSAGE);
  });

  it('rejects CSV text over the byte limit', () => {
    const oversizedCsvText = `date;type;montant\n${'é'.repeat(PORTFOLIO_TAX_IMPORT_MAX_CSV_BYTES)}`;

    expect(getPortfolioTaxImportCsvSizeBytes(oversizedCsvText)).toBeGreaterThan(
      PORTFOLIO_TAX_IMPORT_MAX_CSV_BYTES,
    );
    expect(getPortfolioTaxImportCsvLimitError(oversizedCsvText)).toBe(
      PORTFOLIO_TAX_IMPORT_LIMIT_ERROR_MESSAGE,
    );
  });
});

function createCsvWithDataRows(rowCount: number) {
  return [
    'date;type;montant',
    ...Array.from(
      { length: rowCount },
      (_, index) =>
        `2026-01-${String((index % 28) + 1).padStart(2, '0')};achat;100`,
    ),
  ].join('\n');
}
