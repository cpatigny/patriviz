/**
 * @fileoverview Shared CSV parsing helpers for fiscal-history import parsers.
 */

import { parse } from 'csv-parse/sync';

import {
  centsToSafeNumber,
  minorUnitsToMoneyAmount,
  moneyAmountToMinorUnits,
} from '@/lib/portfolio/money';

export type CsvRecord = Record<string, string>;

export type ParsePortfolioTaxCsvInput = {
  delimiter?: ',' | ';';
  text: string;
};

/**
 * Parses CSV content into normalized record objects with detected delimiter.
 *
 * @param input Raw CSV content and optional delimiter.
 * @returns Parsed CSV records keyed by their original headers.
 */
export function parseCsvRecords(input: ParsePortfolioTaxCsvInput): CsvRecord[] {
  return parse(input.text, {
    bom: true,
    columns: true,
    delimiter: input.delimiter ?? detectCsvDelimiter(input.text),
    relax_column_count: true,
    skip_empty_lines: true,
    trim: true,
  });
}

/**
 * Normalizes one CSV date in ISO or French day/month/year format.
 *
 * @param value Raw CSV field value.
 * @returns ISO date string, or null when invalid.
 */
export function normalizeCsvDate(value: string) {
  const isoDateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);

  if (isoDateMatch) {
    const [, year = '', month = '', day = ''] = isoDateMatch;

    return isValidCalendarDate({
      day,
      month,
      year,
    })
      ? value
      : null;
  }

  const frenchDateMatch = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);

  if (!frenchDateMatch) {
    return null;
  }

  const [, day = '', month = '', year = ''] = frenchDateMatch;

  return isValidCalendarDate({ day, month, year })
    ? `${year}-${month}-${day}`
    : null;
}

/**
 * Normalizes one non-negative money CSV value to a fixed decimal string.
 *
 * @param value Raw CSV field value.
 * @returns Decimal string with two fraction digits, or null when invalid.
 */
export function normalizeCsvMoney(value: string) {
  if (!value) {
    return null;
  }

  const normalizedValue = value.replace(/\s/g, '').replace(',', '.');

  return /^\d+(\.\d{1,2})?$/.test(normalizedValue)
    ? minorUnitsToMoneyAmount(moneyAmountToMinorUnits(normalizedValue))
    : null;
}

/**
 * Normalizes one strictly positive money CSV value.
 *
 * @param value Raw CSV field value.
 * @returns Decimal string with two fraction digits, or null when invalid or zero.
 */
export function normalizeCsvPositiveMoney(value: string) {
  const amount = normalizeCsvMoney(value);

  return amount && moneyAmountToMinorUnits(amount) > BigInt(0) ? amount : null;
}

/**
 * Normalizes an optional strictly positive money CSV value.
 *
 * @param value Raw CSV field value.
 * @returns Decimal money string, null when absent, or `INVALID` when invalid.
 */
export function normalizeOptionalCsvPositiveMoney(value: string) {
  if (!value) {
    return null;
  }

  return normalizeCsvPositiveMoney(value) ?? 'INVALID';
}

/**
 * Normalizes one positive decimal CSV value with a configurable precision.
 *
 * @param value Raw CSV field value.
 * @param fractionDigits Maximum number of fraction digits to preserve.
 * @returns Decimal string, or null when invalid.
 */
export function normalizeCsvDecimal(value: string, fractionDigits = 8) {
  if (!value) {
    return null;
  }

  const normalizedValue = value.replace(/\s/g, '').replace(',', '.');
  const decimalPattern = new RegExp(`^\\d+(\\.\\d{1,${fractionDigits}})?$`);

  return decimalPattern.test(normalizedValue) ? normalizedValue : null;
}

/**
 * Normalizes an optional strictly positive decimal CSV value.
 *
 * @param value Raw CSV field value.
 * @param fractionDigits Maximum number of fraction digits to preserve.
 * @returns Normalized decimal, null when absent, or `INVALID` when invalid.
 */
export function normalizeOptionalCsvPositiveDecimal(
  value: string,
  fractionDigits = 8,
) {
  if (!value) {
    return null;
  }

  const decimal = normalizeCsvDecimal(value, fractionDigits);

  return decimal && isPositiveDecimal(decimal) ? decimal : 'INVALID';
}

/**
 * Converts a normalized money string to integer cents.
 *
 * @param value Normalized money string.
 * @returns Amount in cents, or null when no value is provided.
 */
export function moneyStringToCents(value: string | null | undefined) {
  if (!value) {
    return null;
  }

  return centsToSafeNumber(moneyAmountToMinorUnits(value));
}

/**
 * Reads a CSV field by comparing headers without accents or case.
 *
 * @param record Parsed CSV record.
 * @param header Expected header label.
 * @returns Trimmed field value, or an empty string when absent.
 */
export function readCsvValue(record: CsvRecord, header: string) {
  const entry = Object.entries(record).find(
    ([key]) => normalizeCsvToken(key) === normalizeCsvToken(header),
  );

  return entry?.[1]?.trim() ?? '';
}

/**
 * Reads the first non-empty CSV field from a list of possible headers.
 *
 * @param record Parsed CSV record.
 * @param headers Possible header labels.
 * @returns Trimmed field value, or an empty string when absent.
 */
export function readFirstCsvValue(
  record: CsvRecord,
  headers: readonly string[],
) {
  for (const header of headers) {
    const value = readCsvValue(record, header);

    if (value) {
      return value;
    }
  }

  return '';
}

/**
 * Reads a money amount from common French or English CSV headers.
 *
 * @param record Parsed CSV record.
 * @returns Raw amount field value, or an empty string when absent.
 */
export function readCsvMoneyValue(record: CsvRecord) {
  return readFirstCsvValue(record, ['montant', 'amount', 'value', 'proceeds']);
}

/**
 * Reads an operation date from common French or English CSV headers.
 *
 * @param record Parsed CSV record.
 * @returns Raw date field value, or an empty string when absent.
 */
export function readCsvDateValue(record: CsvRecord) {
  return readFirstCsvValue(record, [
    'date',
    'operation date',
    'transaction date',
    'executed at',
  ]);
}

/**
 * Reads an operation type from common French or English CSV headers.
 *
 * @param record Parsed CSV record.
 * @returns Raw type field value, or an empty string when absent.
 */
export function readCsvTypeValue(record: CsvRecord) {
  return readFirstCsvValue(record, [
    'type',
    'operation',
    'operation type',
    'transaction type',
  ]);
}

/**
 * Reads direct fees from common French or English CSV headers.
 *
 * @param record Parsed CSV record.
 * @returns Raw fee field value, or an empty string when absent.
 */
export function readCsvFeeValue(record: CsvRecord) {
  return readFirstCsvValue(record, ['frais', 'fee', 'fees']);
}

/**
 * Reads a user note from common French or English CSV headers.
 *
 * @param record Parsed CSV record.
 * @returns Raw note field value, or an empty string when absent.
 */
export function readCsvNoteValue(record: CsvRecord) {
  return readFirstCsvValue(record, ['note', 'notes']);
}

/**
 * Reads a position or instrument label from common CSV headers.
 *
 * @param record Parsed CSV record.
 * @returns Raw position field value, or an empty string when absent.
 */
export function readCsvPositionValue(record: CsvRecord) {
  return readFirstCsvValue(record, [
    'support',
    'position',
    'asset',
    'instrument',
  ]);
}

/**
 * Reads a quantity from common French or English CSV headers.
 *
 * @param record Parsed CSV record.
 * @returns Raw quantity field value, or an empty string when absent.
 */
export function readCsvQuantityValue(record: CsvRecord) {
  return readFirstCsvValue(record, ['quantité', 'quantity']);
}

/**
 * Reads a unit price from common French or English CSV headers.
 *
 * @param record Parsed CSV record.
 * @returns Raw unit-price field value, or an empty string when absent.
 */
export function readCsvUnitPriceValue(record: CsvRecord) {
  return readFirstCsvValue(record, ['prix unitaire', 'unit price']);
}

/**
 * Normalizes a CSV type/header token for lenient matching.
 *
 * @param value Raw token.
 * @returns Lowercase token without diacritics.
 */
export function normalizeCsvToken(value: string) {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();
}

function detectCsvDelimiter(text: string): ',' | ';' {
  const firstNonEmptyLine =
    text
      .split(/\r?\n/)
      .find((line) => line.trim().length > 0)
      ?.trim() ?? '';

  const commaCount = countCharacter(firstNonEmptyLine, ',');
  const semicolonCount = countCharacter(firstNonEmptyLine, ';');

  return commaCount > semicolonCount ? ',' : ';';
}

function countCharacter(value: string, character: ',' | ';') {
  return [...value].filter((current) => current === character).length;
}

function isValidCalendarDate({
  day,
  month,
  year,
}: {
  day: string;
  month: string;
  year: string;
}) {
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));

  return (
    date.getUTCFullYear() === Number(year) &&
    date.getUTCMonth() === Number(month) - 1 &&
    date.getUTCDate() === Number(day)
  );
}

function isPositiveDecimal(value: string) {
  const [integerPart = '0', decimalPart = ''] = value.split('.');

  return (
    BigInt(integerPart) > BigInt(0) || BigInt(decimalPart || '0') > BigInt(0)
  );
}
