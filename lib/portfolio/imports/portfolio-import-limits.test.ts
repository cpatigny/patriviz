import { describe, expect, it } from '@jest/globals';

import {
  PORTFOLIO_IMPORT_MAX_COLUMNS,
  PORTFOLIO_IMPORT_MAX_CSV_BYTES,
  PORTFOLIO_IMPORT_MAX_DATA_ROWS,
  countPortfolioImportCsvDataRows,
  getPortfolioImportCsvLimitError,
  getPortfolioImportCsvSizeBytes,
} from './portfolio-import-limits';

describe('portfolio import limits', () => {
  it('counts non-empty data rows excluding the header', () => {
    expect(countPortfolioImportCsvDataRows('date;value\n\n2026-01-01;1')).toBe(
      1,
    );
  });

  it('rejects oversized row and column counts', () => {
    const tooManyRows = [
      'date;value',
      ...Array.from(
        { length: PORTFOLIO_IMPORT_MAX_DATA_ROWS + 1 },
        (_, index) => `2026-01-${String((index % 28) + 1).padStart(2, '0')};1`,
      ),
    ].join('\n');
    const tooManyColumns = `${Array.from(
      { length: PORTFOLIO_IMPORT_MAX_COLUMNS + 1 },
      (_, index) => `col${index}`,
    ).join(';')}\n${Array.from(
      { length: PORTFOLIO_IMPORT_MAX_COLUMNS + 1 },
      () => 'value',
    ).join(';')}`;

    expect(getPortfolioImportCsvLimitError(tooManyRows)).toMatch(
      /trop de lignes/,
    );
    expect(getPortfolioImportCsvLimitError(tooManyColumns)).toMatch(
      /trop de colonnes/,
    );
  });

  it('measures CSV payload size and rejects oversized content', () => {
    expect(getPortfolioImportCsvSizeBytes('date;value\n2026-01-01;1')).toBe(23);

    expect(
      getPortfolioImportCsvLimitError(
        'x'.repeat(PORTFOLIO_IMPORT_MAX_CSV_BYTES + 1),
      ),
    ).toMatch(/trop volumineux/);
  });
});
