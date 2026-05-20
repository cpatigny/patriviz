/**
 * @fileoverview Shared CSV parsing and normalization helpers for portfolio
 * imports.
 */

import { parse } from 'csv-parse/sync';

import { DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY } from '@/lib/constants/portfolio';
import { isValidDateOnlyString } from '@/lib/validation/date-only';

export type PortfolioImportCsvRecord = Record<string, string>;

/**
 * Parses a strict Patriviz CSV template using semicolon separators.
 *
 * @param text Raw CSV content.
 * @returns Parsed records keyed by original headers.
 */
export function parsePortfolioImportCsvRecords(
  text: string,
): PortfolioImportCsvRecord[] {
  return parse(text, {
    bom: true,
    columns: true,
    delimiter: ';',
    relax_column_count: false,
    skip_empty_lines: true,
    trim: true,
  });
}

/**
 * Reads a CSV field by comparing headers without accents or case.
 *
 * @param record Parsed CSV record.
 * @param header Expected header label.
 * @returns Trimmed value, or an empty string when absent.
 */
export function readPortfolioImportCsvValue(
  record: PortfolioImportCsvRecord,
  header: string,
) {
  const entry = Object.entries(record).find(
    ([key]) =>
      normalizePortfolioImportCsvToken(key) ===
      normalizePortfolioImportCsvToken(header),
  );

  return entry?.[1]?.trim() ?? '';
}

/**
 * Reads the first non-empty CSV field from several candidate headers.
 *
 * @param record Parsed CSV record.
 * @param headers Candidate header labels.
 * @returns Trimmed value, or an empty string when absent.
 */
export function readFirstPortfolioImportCsvValue(
  record: PortfolioImportCsvRecord,
  headers: readonly string[],
) {
  for (const header of headers) {
    const value = readPortfolioImportCsvValue(record, header);

    if (value) {
      return value;
    }
  }

  return '';
}

/**
 * Normalizes a CSV header or enum token for strict-but-accent-tolerant
 * matching.
 *
 * @param value Raw CSV token.
 * @returns Lowercase token without diacritics.
 */
export function normalizePortfolioImportCsvToken(value: string) {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();
}

/**
 * Normalizes a CSV date in ISO or French day/month/year format.
 *
 * @param value Raw CSV field value.
 * @returns ISO date string, or null when invalid.
 */
export function normalizePortfolioImportCsvDate(value: string) {
  const trimmedValue = value.trim();

  if (isValidDateOnlyString(trimmedValue)) {
    return trimmedValue;
  }

  const frenchDateMatch = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(trimmedValue);

  if (!frenchDateMatch) {
    return null;
  }

  const [, day = '', month = '', year = ''] = frenchDateMatch;
  const isoDate = `${year}-${month}-${day}`;

  return isValidDateOnlyString(isoDate) ? isoDate : null;
}

/**
 * Normalizes one positive CSV money value to a fixed decimal string.
 *
 * Thousands separators are intentionally rejected in V1 to avoid ambiguity
 * with French decimal commas.
 *
 * @param value Raw CSV field value.
 * @returns Decimal string with two fraction digits, or null when invalid.
 */
export function normalizePortfolioImportCsvPositiveMoney(value: string) {
  const normalizedValue = value.trim().replace(',', '.');

  if (!/^\d+(?:\.\d{1,2})?$/.test(normalizedValue)) {
    return null;
  }

  const [integerPart = '0', decimalPart = ''] = normalizedValue.split('.');

  if (Number(integerPart) === 0 && Number(decimalPart) === 0) {
    return null;
  }

  return `${integerPart}.${decimalPart.padEnd(2, '0')}`;
}

/**
 * Normalizes an optional positive decimal CSV value.
 *
 * @param value Raw CSV field value.
 * @param fractionDigits Maximum number of fraction digits.
 * @returns Decimal string, null when absent, or `INVALID` when invalid.
 */
export function normalizePortfolioImportOptionalPositiveDecimal(
  value: string,
  fractionDigits = 8,
) {
  const normalizedValue = value.trim().replace(',', '.');

  if (!normalizedValue) {
    return null;
  }

  const decimalPattern = new RegExp(`^\\d+(?:\\.\\d{1,${fractionDigits}})?$`);

  if (!decimalPattern.test(normalizedValue)) {
    return 'INVALID';
  }

  const [integerPart = '0', decimalPart = ''] = normalizedValue.split('.');
  const isPositive =
    BigInt(integerPart) > BigInt(0) || BigInt(decimalPart || '0') > BigInt(0);

  return isPositive
    ? `${integerPart}.${decimalPart.padEnd(fractionDigits, '0')}`
    : 'INVALID';
}

/**
 * Normalizes one import currency and verifies it matches the account currency.
 *
 * @param value Raw CSV currency field.
 * @param accountCurrency Account currency expected by the import.
 * @returns Currency code, or null when absent or mismatched.
 */
export function normalizePortfolioImportCurrency(
  value: string,
  accountCurrency = DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY,
) {
  const currency = value.trim().toUpperCase();

  return currency && currency === accountCurrency ? currency : null;
}
