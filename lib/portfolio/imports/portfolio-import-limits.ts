/**
 * @fileoverview Limits for portfolio CSV imports before staging.
 */

export const PORTFOLIO_IMPORT_MAX_CSV_BYTES = 256 * 1024;
export const PORTFOLIO_IMPORT_MAX_DATA_ROWS = 2_000;
export const PORTFOLIO_IMPORT_MAX_COLUMNS = 32;
export const PORTFOLIO_IMPORT_LIMIT_HELP_TEXT =
  'CSV limité à 2 000 lignes, 32 colonnes et 256 Ko.';

/**
 * Returns the UTF-8 byte size of a CSV string.
 *
 * @param text Raw CSV content.
 * @returns Size in bytes.
 */
export function getPortfolioImportCsvSizeBytes(text: string) {
  return new TextEncoder().encode(text).byteLength;
}

/**
 * Counts non-empty data rows, excluding the first header row.
 *
 * @param text Raw CSV content.
 * @returns Number of non-empty data rows.
 */
export function countPortfolioImportCsvDataRows(text: string) {
  const nonEmptyRows = text
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0);

  return Math.max(nonEmptyRows.length - 1, 0);
}

/**
 * Returns a user-facing limit error for an import CSV, or null when acceptable.
 *
 * @param text Raw CSV content.
 * @returns Error message when the content exceeds production limits.
 */
export function getPortfolioImportCsvLimitError(text: string) {
  if (getPortfolioImportCsvSizeBytes(text) > PORTFOLIO_IMPORT_MAX_CSV_BYTES) {
    return 'Le CSV est trop volumineux pour être importé.';
  }

  if (countPortfolioImportCsvDataRows(text) > PORTFOLIO_IMPORT_MAX_DATA_ROWS) {
    return 'Le CSV contient trop de lignes pour un import.';
  }

  const header = text.split(/\r?\n/).find((line) => line.trim().length > 0);

  if (header && header.split(';').length > PORTFOLIO_IMPORT_MAX_COLUMNS) {
    return 'Le CSV contient trop de colonnes pour un import Patriviz.';
  }

  return null;
}
