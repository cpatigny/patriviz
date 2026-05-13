/**
 * @fileoverview CSV parser for CTO fiscal-history imports.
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
  normalizeCsvDecimal,
  normalizeCsvMoney,
  normalizeCsvToken,
  parseCsvRecords,
  readFirstCsvValue,
  readCsvValue,
  type CsvRecord,
  type ParsePortfolioTaxCsvInput,
} from './tax-import-csv-shared';

/**
 * Parses a CTO fiscal-history CSV into import staging rows.
 *
 * @param input Raw CSV content and optional delimiter.
 * @returns Staging rows containing raw data, normalized tax facts, or row-level
 * validation errors.
 */
export function parseBrokerageTaxImportCsv(
  input: ParsePortfolioTaxCsvInput,
): PortfolioTaxImportRowInput[] {
  const records = parseCsvRecords(input);

  return records.map((record, index) =>
    normalizeBrokerageTaxImportRecord(record, index + 1),
  );
}

function normalizeBrokerageTaxImportRecord(
  record: CsvRecord,
  rowIndex: number,
): PortfolioTaxImportRowInput {
  const acquiredAt = normalizeCsvDate(readCsvValue(record, 'date'));
  const amount = normalizeCsvMoney(readCsvMoneyValue(record));
  const kind = normalizeBrokerageTaxLotKind(readCsvValue(record, 'type'));

  if (!acquiredAt || !amount || !kind) {
    return {
      errorMessage: 'Ligne CTO invalide : date, type ou montant non reconnu.',
      rawData: record,
      rowIndex,
      status: PORTFOLIO_TAX_IMPORT_ROW_STATUSES.error,
    };
  }

  const explicitCostBasisAmount = normalizeCsvMoney(
    readFirstCsvValue(record, ['prix de revient', 'cost basis']),
  );
  const costBasisAmount =
    kind === PORTFOLIO_TAX_LOT_KINDS.securityAcquisition
      ? (explicitCostBasisAmount ?? amount)
      : explicitCostBasisAmount;

  return {
    normalizedData: {
      acquiredAt,
      amount,
      costBasisAmount,
      feeAmount: normalizeCsvMoney(readCsvFeeValue(record)),
      kind,
      notes: readCsvNoteValue(record) || null,
      positionLabel: readCsvPositionValue(record) || null,
      productType: PORTFOLIO_TAX_LOT_PRODUCT_TYPES.security,
      quantity: normalizeCsvDecimal(readCsvQuantityValue(record)),
      taxRegime: PORTFOLIO_TAX_LOT_REGIMES.capitalGains,
      unitPrice: normalizeCsvDecimal(readCsvUnitPriceValue(record)),
    },
    rawData: record,
    rowIndex,
    status: PORTFOLIO_TAX_IMPORT_ROW_STATUSES.ready,
  };
}

function readCsvMoneyValue(record: CsvRecord) {
  return readFirstCsvValue(record, ['montant', 'amount', 'value', 'proceeds']);
}

function readCsvFeeValue(record: CsvRecord) {
  return readFirstCsvValue(record, ['frais', 'fee', 'fees']);
}

function readCsvNoteValue(record: CsvRecord) {
  return readFirstCsvValue(record, ['note', 'notes']);
}

function readCsvPositionValue(record: CsvRecord) {
  return readFirstCsvValue(record, ['position', 'asset', 'instrument']);
}

function readCsvQuantityValue(record: CsvRecord) {
  return readFirstCsvValue(record, ['quantité', 'quantity']);
}

function readCsvUnitPriceValue(record: CsvRecord) {
  return readFirstCsvValue(record, ['prix unitaire', 'unit price']);
}

function normalizeBrokerageTaxLotKind(value: string) {
  const normalizedValue = normalizeCsvToken(value);
  const compactValue = normalizedValue.replace(/[\s_-]/g, '');

  if (isBrokerageAcquisitionType(normalizedValue)) {
    return PORTFOLIO_TAX_LOT_KINDS.securityAcquisition;
  }

  if (isBrokerageDisposalType(normalizedValue)) {
    return PORTFOLIO_TAX_LOT_KINDS.securityDisposal;
  }

  if (isBrokerageTransferInType(normalizedValue, compactValue)) {
    return PORTFOLIO_TAX_LOT_KINDS.transferIn;
  }

  return null;
}

function isBrokerageAcquisitionType(normalizedValue: string) {
  return (
    hasAnyBrokerageTypeToken(normalizedValue, [
      'acquisition',
      'achat',
      'purchase',
    ]) || normalizedValue === 'buy'
  );
}

function isBrokerageDisposalType(normalizedValue: string) {
  return (
    hasAnyBrokerageTypeToken(normalizedValue, [
      'cession',
      'vente',
      'disposal',
    ]) || normalizedValue === 'sell'
  );
}

function isBrokerageTransferInType(
  normalizedValue: string,
  compactValue: string,
) {
  return (
    hasAnyBrokerageTypeToken(normalizedValue, [
      'transfert entrant',
      'apport de titres',
      'incoming transfer',
    ]) || compactValue === 'transferin'
  );
}

function hasAnyBrokerageTypeToken(
  normalizedValue: string,
  tokens: readonly string[],
) {
  return tokens.some((token) => normalizedValue.includes(token));
}
