/**
 * @fileoverview Shared limits for pasted fiscal CSV imports.
 */

export const PORTFOLIO_TAX_IMPORT_MAX_CSV_BYTES = 256 * 1024;
export const PORTFOLIO_TAX_IMPORT_MAX_DATA_ROWS = 300;

const PORTFOLIO_TAX_IMPORT_MAX_CSV_SIZE_LABEL = formatCsvSizeLimit(
  PORTFOLIO_TAX_IMPORT_MAX_CSV_BYTES,
);

export const PORTFOLIO_TAX_IMPORT_LIMIT_HELP_TEXT = `Limite : ${PORTFOLIO_TAX_IMPORT_MAX_DATA_ROWS} lignes et ${PORTFOLIO_TAX_IMPORT_MAX_CSV_SIZE_LABEL} par import.`;

export const PORTFOLIO_TAX_IMPORT_LIMIT_ERROR_MESSAGE = `Import trop volumineux : collez au maximum ${PORTFOLIO_TAX_IMPORT_MAX_DATA_ROWS} lignes et ${PORTFOLIO_TAX_IMPORT_MAX_CSV_SIZE_LABEL} par import. Scindez le CSV en plusieurs imports si besoin.`;

function formatCsvSizeLimit(bytes: number) {
  const kibibytes = bytes / 1024;

  return Number.isInteger(kibibytes)
    ? `${kibibytes} Ko`
    : `${kibibytes.toFixed(1)} Ko`;
}

/**
 * Counts the UTF-8 payload size of pasted CSV text.
 *
 * @param text Raw pasted CSV content.
 * @returns Size in bytes once submitted to the server.
 */
export function getPortfolioTaxImportCsvSizeBytes(text: string) {
  return new TextEncoder().encode(text).byteLength;
}

/**
 * Counts non-empty CSV data lines, excluding the header row.
 *
 * @param text Raw pasted CSV content.
 * @returns Number of non-empty data rows visible in the pasted CSV.
 */
export function countPortfolioTaxImportCsvDataRows(text: string) {
  const nonEmptyLineCount = text
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0).length;

  return Math.max(nonEmptyLineCount - 1, 0);
}

/**
 * Validates pasted CSV text against product-level import limits.
 *
 * @param text Raw pasted CSV content.
 * @returns User-facing error message when the import is too large, otherwise null.
 */
export function getPortfolioTaxImportCsvLimitError(text: string) {
  const exceedsByteLimit =
    getPortfolioTaxImportCsvSizeBytes(text) >
    PORTFOLIO_TAX_IMPORT_MAX_CSV_BYTES;
  const exceedsRowLimit =
    countPortfolioTaxImportCsvDataRows(text) >
    PORTFOLIO_TAX_IMPORT_MAX_DATA_ROWS;

  return exceedsByteLimit || exceedsRowLimit
    ? PORTFOLIO_TAX_IMPORT_LIMIT_ERROR_MESSAGE
    : null;
}
