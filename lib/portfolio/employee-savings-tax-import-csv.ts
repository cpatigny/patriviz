/**
 * @fileoverview CSV parser for PEE/PERCO fiscal-history imports.
 */

import {
  PORTFOLIO_TAX_IMPORT_ROW_STATUSES,
  PORTFOLIO_TAX_LOT_KINDS,
  PORTFOLIO_TAX_LOT_PRODUCT_TYPES,
  PORTFOLIO_TAX_LOT_REGIMES,
} from '@/lib/constants/portfolio';

import type { PortfolioTaxImportRowInput } from './portfolio-tax-import-repository';
import {
  normalizeCsvDate,
  normalizeCsvMoney,
  normalizeCsvToken,
  parseCsvRecords,
  readCsvValue,
  readFirstCsvValue,
  type CsvRecord,
  type ParsePortfolioTaxCsvInput,
} from './tax-import-csv-shared';

/**
 * Parses a PEE/PERCO fiscal-history CSV into import staging rows.
 *
 * @param input Raw CSV content and optional delimiter.
 * @returns Staging rows containing raw data, normalized tax facts, or row-level
 * validation errors.
 */
export function parseEmployeeSavingsTaxImportCsv(
  input: ParsePortfolioTaxCsvInput,
): PortfolioTaxImportRowInput[] {
  const records = parseCsvRecords(input);

  return records.map((record, index) =>
    normalizeEmployeeSavingsTaxImportRecord(record, index + 1),
  );
}

function normalizeEmployeeSavingsTaxImportRecord(
  record: CsvRecord,
  rowIndex: number,
): PortfolioTaxImportRowInput {
  const acquiredAt = normalizeCsvDate(readCsvValue(record, 'date'));
  const amount = normalizeCsvMoney(readCsvMoneyValue(record));
  const kind = normalizeEmployeeSavingsTaxLotKind(readCsvValue(record, 'type'));

  if (!acquiredAt || !amount || !kind) {
    return {
      errorMessage:
        'Ligne épargne salariale invalide : date, type ou montant non reconnu.',
      rawData: record,
      rowIndex,
      status: PORTFOLIO_TAX_IMPORT_ROW_STATUSES.error,
    };
  }

  const availableAt = normalizeCsvDate(
    readFirstCsvValue(record, [
      'date de disponibilité',
      'disponible le',
      'disponibilité',
      'available at',
      'available on',
    ]),
  );

  if (kind === PORTFOLIO_TAX_LOT_KINDS.employeeSavingsPayment && !availableAt) {
    return {
      errorMessage:
        'Ligne épargne salariale invalide : date de disponibilité requise pour un versement.',
      rawData: record,
      rowIndex,
      status: PORTFOLIO_TAX_IMPORT_ROW_STATUSES.error,
    };
  }

  return {
    normalizedData: {
      acquiredAt,
      amount,
      availableAt,
      kind,
      notes: readCsvNoteValue(record) || null,
      positionLabel: readCsvPositionValue(record) || null,
      productType: PORTFOLIO_TAX_LOT_PRODUCT_TYPES.employeeSavingsUnit,
      taxableProductAmount:
        kind === PORTFOLIO_TAX_LOT_KINDS.employeeSavingsProduct ? amount : null,
      taxRegime:
        kind === PORTFOLIO_TAX_LOT_KINDS.employeeSavingsProduct
          ? PORTFOLIO_TAX_LOT_REGIMES.socialContributionsOnly
          : PORTFOLIO_TAX_LOT_REGIMES.employeeSavingsLocked,
    },
    rawData: record,
    rowIndex,
    status: PORTFOLIO_TAX_IMPORT_ROW_STATUSES.ready,
  };
}

function readCsvMoneyValue(record: CsvRecord) {
  return readFirstCsvValue(record, ['montant', 'amount', 'value']);
}

function readCsvNoteValue(record: CsvRecord) {
  return readFirstCsvValue(record, ['note', 'notes']);
}

function readCsvPositionValue(record: CsvRecord) {
  return readFirstCsvValue(record, ['position', 'asset', 'instrument']);
}

function normalizeEmployeeSavingsTaxLotKind(value: string) {
  const normalizedValue = normalizeCsvToken(value);
  const compactValue = normalizedValue.replace(/[\s_-]/g, '');

  if (isEmployeeSavingsPaymentType(normalizedValue)) {
    return PORTFOLIO_TAX_LOT_KINDS.employeeSavingsPayment;
  }

  if (isEmployeeSavingsProductType(normalizedValue, compactValue)) {
    return PORTFOLIO_TAX_LOT_KINDS.employeeSavingsProduct;
  }

  return null;
}

function isEmployeeSavingsPaymentType(normalizedValue: string) {
  return hasAnyEmployeeSavingsTypeToken(normalizedValue, [
    'versement',
    'abondement',
    'participation',
    'interessement',
    'prime',
  ]);
}

function isEmployeeSavingsProductType(
  normalizedValue: string,
  compactValue: string,
) {
  return (
    hasAnyEmployeeSavingsTypeToken(normalizedValue, [
      'produit',
      'gain',
      'plus-value',
      'plus value',
      'interet',
      'revenu',
    ]) || compactValue.includes('plusvalue')
  );
}

function hasAnyEmployeeSavingsTypeToken(
  normalizedValue: string,
  tokens: readonly string[],
) {
  return tokens.some((token) => normalizedValue.includes(token));
}
