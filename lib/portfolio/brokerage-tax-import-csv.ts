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
  const amount = normalizeCsvMoney(readCsvValue(record, 'montant'));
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
    readCsvValue(record, 'prix de revient'),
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
      feeAmount: normalizeCsvMoney(readCsvValue(record, 'frais')),
      kind,
      notes: readCsvValue(record, 'note') || null,
      positionLabel: readCsvValue(record, 'position') || null,
      productType: PORTFOLIO_TAX_LOT_PRODUCT_TYPES.security,
      quantity: normalizeCsvDecimal(readCsvValue(record, 'quantité')),
      taxRegime: PORTFOLIO_TAX_LOT_REGIMES.capitalGains,
      unitPrice: normalizeCsvDecimal(readCsvValue(record, 'prix unitaire')),
    },
    rawData: record,
    rowIndex,
    status: PORTFOLIO_TAX_IMPORT_ROW_STATUSES.ready,
  };
}

function normalizeBrokerageTaxLotKind(value: string) {
  const normalizedValue = normalizeCsvToken(value);

  if (
    normalizedValue.includes('acquisition') ||
    normalizedValue.includes('achat')
  ) {
    return PORTFOLIO_TAX_LOT_KINDS.securityAcquisition;
  }

  if (
    normalizedValue.includes('cession') ||
    normalizedValue.includes('vente')
  ) {
    return PORTFOLIO_TAX_LOT_KINDS.securityDisposal;
  }

  if (
    normalizedValue.includes('transfert entrant') ||
    normalizedValue.includes('apport de titres')
  ) {
    return PORTFOLIO_TAX_LOT_KINDS.transferIn;
  }

  return null;
}
