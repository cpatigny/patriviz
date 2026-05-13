/**
 * @fileoverview CSV parser for crypto fiscal-history imports.
 */

import {
  PORTFOLIO_TAX_IMPORT_ROW_STATUSES,
  PORTFOLIO_TAX_LOT_KINDS,
  PORTFOLIO_TAX_LOT_PRODUCT_TYPES,
  PORTFOLIO_TAX_LOT_REGIMES,
} from '@/lib/constants/portfolio';

import { getCryptoDisposalImportValidationError } from './crypto-tax-import-validation';
import type { PortfolioTaxImportRowInput } from './portfolio-tax-import-repository';
import {
  moneyStringToCents,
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
 * Parses a crypto fiscal-history CSV into import staging rows.
 *
 * @param input Raw CSV content and optional delimiter.
 * @returns Staging rows containing raw data, normalized tax facts, or row-level
 * validation errors.
 */
export function parseCryptoTaxImportCsv(
  input: ParsePortfolioTaxCsvInput,
): PortfolioTaxImportRowInput[] {
  const records = parseCsvRecords(input);

  return records.map((record, index) =>
    normalizeCryptoTaxImportRecord(record, index + 1),
  );
}

function normalizeCryptoTaxImportRecord(
  record: CsvRecord,
  rowIndex: number,
): PortfolioTaxImportRowInput {
  const acquiredAt = normalizeCsvDate(readCsvValue(record, 'date'));
  const amount = normalizeCsvMoney(readCsvMoneyValue(record));
  const kind = normalizeCryptoTaxLotKind(readCsvValue(record, 'type'));

  if (!acquiredAt || !amount || !kind) {
    return {
      errorMessage:
        'Ligne crypto invalide : date, type ou montant non reconnu.',
      rawData: record,
      rowIndex,
      status: PORTFOLIO_TAX_IMPORT_ROW_STATUSES.error,
    };
  }

  const feeAmount = normalizeCsvMoney(readCsvFeeValue(record));
  const globalAcquisitionCostAmount = normalizeCsvMoney(
    readFirstCsvValue(record, [
      'prix total acquisition portefeuille',
      'global acquisition cost',
      'total acquisition cost',
    ]),
  );
  const globalPortfolioValueBeforeDisposalAmount = normalizeCsvMoney(
    readFirstCsvValue(record, [
      'valeur portefeuille avant cession',
      'portfolio value before disposal',
      'global portfolio value',
    ]),
  );
  const cryptoDisposalError =
    kind === PORTFOLIO_TAX_LOT_KINDS.cryptoDisposal
      ? getCryptoDisposalImportValidationError({
          disposalFeeCents: moneyStringToCents(feeAmount) ?? 0,
          disposalProceedsCents: moneyStringToCents(amount),
          globalAcquisitionCostCents: moneyStringToCents(
            globalAcquisitionCostAmount,
          ),
          globalPortfolioValueBeforeDisposalCents: moneyStringToCents(
            globalPortfolioValueBeforeDisposalAmount,
          ),
        })
      : null;

  if (cryptoDisposalError) {
    return {
      errorMessage: cryptoDisposalError,
      rawData: record,
      rowIndex,
      status: PORTFOLIO_TAX_IMPORT_ROW_STATUSES.error,
    };
  }

  const normalizedData = {
    acquiredAt,
    amount,
    feeAmount,
    kind,
    metadata:
      kind === PORTFOLIO_TAX_LOT_KINDS.cryptoDisposal
        ? {
            cryptoDisposal: {
              globalAcquisitionCostAmount,
              globalPortfolioValueBeforeDisposalAmount,
            },
          }
        : undefined,
    notes: readCsvNoteValue(record) || null,
    positionLabel: readCsvPositionValue(record) || null,
    productType: PORTFOLIO_TAX_LOT_PRODUCT_TYPES.cryptoAsset,
    quantity: normalizeCsvDecimal(readCsvQuantityValue(record)),
    taxRegime:
      kind === PORTFOLIO_TAX_LOT_KINDS.cryptoConversion
        ? PORTFOLIO_TAX_LOT_REGIMES.unknown
        : PORTFOLIO_TAX_LOT_REGIMES.capitalGains,
    unitPrice: normalizeCsvDecimal(readCsvUnitPriceValue(record)),
  };

  return {
    normalizedData: {
      ...normalizedData,
      ...(kind === PORTFOLIO_TAX_LOT_KINDS.cryptoAcquisition
        ? { costBasisAmount: amount }
        : {}),
    },
    rawData: record,
    rowIndex,
    status: PORTFOLIO_TAX_IMPORT_ROW_STATUSES.ready,
  };
}

function readCsvMoneyValue(record: CsvRecord) {
  return readFirstCsvValue(record, ['montant', 'amount', 'value']);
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

function normalizeCryptoTaxLotKind(value: string) {
  const normalizedValue = normalizeCsvToken(value);
  const compactValue = normalizedValue.replace(/[\s_-]/g, '');

  if (normalizedValue.includes('acquisition') || normalizedValue === 'achat') {
    return PORTFOLIO_TAX_LOT_KINDS.cryptoAcquisition;
  }

  if (
    normalizedValue.includes('cession') ||
    normalizedValue.includes('retrait fiat') ||
    normalizedValue === 'vente' ||
    compactValue === 'cashout'
  ) {
    return PORTFOLIO_TAX_LOT_KINDS.cryptoDisposal;
  }

  if (normalizedValue.includes('conversion')) {
    return PORTFOLIO_TAX_LOT_KINDS.cryptoConversion;
  }

  return null;
}
