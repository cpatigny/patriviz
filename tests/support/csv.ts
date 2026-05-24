/**
 * @fileoverview Shared CSV fixture builders for import limit and form tests.
 */

/**
 * Creates a small tax import CSV with the requested number of data rows.
 *
 * @param rowCount - Number of data rows to include after the header.
 * @returns CSV text using semicolon separators.
 */
export function createTaxImportCsvWithDataRows(rowCount: number) {
  return createCsvWithDataRows({
    createRow: (index) =>
      `2026-01-${String((index % 28) + 1).padStart(2, '0')};achat;100`,
    header: 'date;type;montant',
    rowCount,
  });
}

/**
 * Creates a valuation import CSV with the requested number of data rows.
 *
 * @param rowCount - Number of data rows to include after the header.
 * @returns CSV text using semicolon separators.
 */
export function createValuationImportCsvWithDataRows(rowCount: number) {
  return createCsvWithDataRows({
    createRow: (index) =>
      `2026-05-${String((index % 28) + 1).padStart(2, '0')};ETF World;FR0014003IY1;CW8;12345,67;EUR`,
    header: 'date;position_label;isin;symbol;value;currency',
    rowCount,
  });
}

function createCsvWithDataRows(input: {
  createRow: (index: number) => string;
  header: string;
  rowCount: number;
}) {
  return [
    input.header,
    ...Array.from({ length: input.rowCount }, (_, index) =>
      input.createRow(index),
    ),
  ].join('\n');
}
