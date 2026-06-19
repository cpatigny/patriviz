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
  normalizeCsvMoney,
  normalizeCsvPositiveMoney,
  normalizeCsvToken,
  normalizeOptionalCsvPositiveDecimal,
  parseCsvRecords,
  readCsvDateValue,
  readCsvFeeValue,
  readCsvMoneyValue,
  readCsvNoteValue,
  readCsvPositionValue,
  readCsvQuantityValue,
  readCsvTypeValue,
  readCsvUnitPriceValue,
  readFirstCsvValue,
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
  const acquiredAt = normalizeCsvDate(readCsvDateValue(record));
  const amount = normalizeCsvPositiveMoney(readCsvMoneyValue(record));
  const kind = normalizeCryptoTaxLotKind(readCsvTypeValue(record));

  if (!acquiredAt || !amount || !kind) {
    return {
      errorMessage: getInvalidCryptoRequiredFieldsMessage({
        acquiredAt,
        amount,
        kind,
      }),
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
  const cryptoDisposalError = getCryptoDisposalValidationError({
    amount,
    feeAmount,
    globalAcquisitionCostAmount,
    globalPortfolioValueBeforeDisposalAmount,
    kind,
  });

  if (cryptoDisposalError) {
    return {
      errorMessage: cryptoDisposalError,
      rawData: record,
      rowIndex,
      status: PORTFOLIO_TAX_IMPORT_ROW_STATUSES.error,
    };
  }

  const marketData = normalizeCryptoOptionalMarketData(record);

  if (!marketData) {
    return {
      errorMessage:
        'Ligne crypto invalide : quantité (quantité/quantity) et prix unitaire (prix unitaire/unit price) doivent être vides ou strictement positifs.',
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
    quantity: marketData.quantity,
    taxRegime:
      kind === PORTFOLIO_TAX_LOT_KINDS.cryptoConversion
        ? PORTFOLIO_TAX_LOT_REGIMES.unknown
        : PORTFOLIO_TAX_LOT_REGIMES.capitalGains,
    unitPrice: marketData.unitPrice,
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

function getInvalidCryptoRequiredFieldsMessage(input: {
  acquiredAt: string | null;
  amount: string | null;
  kind: ReturnType<typeof normalizeCryptoTaxLotKind>;
}) {
  if (!input.acquiredAt) {
    return 'Ligne crypto invalide : vérifiez la date (date), au format AAAA-MM-JJ ou JJ/MM/AAAA.';
  }

  if (!input.kind) {
    return 'Ligne crypto invalide : vérifiez le type (type), par exemple Achat, Cession ou Conversion.';
  }

  if (!input.amount) {
    return 'Ligne crypto invalide : le montant (montant/amount) doit être strictement positif.';
  }

  return 'Ligne crypto invalide : vérifiez date (date), type (type) et montant (montant/amount).';
}

function getCryptoDisposalValidationError({
  amount,
  feeAmount,
  globalAcquisitionCostAmount,
  globalPortfolioValueBeforeDisposalAmount,
  kind,
}: {
  amount: string;
  feeAmount: string | null;
  globalAcquisitionCostAmount: string | null;
  globalPortfolioValueBeforeDisposalAmount: string | null;
  kind: ReturnType<typeof normalizeCryptoTaxLotKind>;
}) {
  if (kind !== PORTFOLIO_TAX_LOT_KINDS.cryptoDisposal) {
    return null;
  }

  return getCryptoDisposalImportValidationError({
    disposalFeeCents: moneyStringToCents(feeAmount) ?? 0,
    disposalProceedsCents: moneyStringToCents(amount),
    globalAcquisitionCostCents: moneyStringToCents(globalAcquisitionCostAmount),
    globalPortfolioValueBeforeDisposalCents: moneyStringToCents(
      globalPortfolioValueBeforeDisposalAmount,
    ),
  });
}

function normalizeCryptoOptionalMarketData(record: CsvRecord) {
  const quantity = normalizeOptionalCsvPositiveDecimal(
    readCsvQuantityValue(record),
  );
  const unitPrice = normalizeOptionalCsvPositiveDecimal(
    readCsvUnitPriceValue(record),
  );

  return quantity === 'INVALID' || unitPrice === 'INVALID'
    ? null
    : { quantity, unitPrice };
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
