/**
 * @fileoverview CSV parser for assurance-vie fiscal-history imports.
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
  type CsvRecord,
  type ParsePortfolioTaxCsvInput,
} from './tax-import-csv-shared';

/**
 * Parses an assurance-vie fiscal-history CSV into import staging rows.
 *
 * @param input Raw CSV content and optional delimiter.
 * @returns Staging rows containing raw data, normalized tax facts, or row-level
 * validation errors.
 */
export function parseLifeInsuranceTaxImportCsv(
  input: ParsePortfolioTaxCsvInput,
): PortfolioTaxImportRowInput[] {
  const records = parseCsvRecords(input);

  return records.map((record, index) =>
    normalizeLifeInsuranceTaxImportRecord(record, index + 1),
  );
}

function normalizeLifeInsuranceTaxImportRecord(
  record: CsvRecord,
  rowIndex: number,
): PortfolioTaxImportRowInput {
  const acquiredAt = normalizeCsvDate(readCsvValue(record, 'date'));
  const amount = normalizeCsvMoney(readCsvValue(record, 'montant'));
  const typeValue = readCsvValue(record, 'type');
  const kind = normalizeLifeInsuranceTaxLotKind(typeValue);

  if (!acquiredAt || !amount || !kind) {
    return {
      errorMessage:
        'Ligne assurance-vie invalide : date, type ou montant non reconnu.',
      rawData: record,
      rowIndex,
      status: PORTFOLIO_TAX_IMPORT_ROW_STATUSES.error,
    };
  }

  return {
    normalizedData: {
      acquiredAt,
      amount,
      kind,
      notes: readCsvValue(record, 'note') || null,
      positionLabel: readCsvValue(record, 'position') || null,
      productType: normalizeLifeInsuranceProductType(
        readCsvValue(record, 'support'),
      ),
      socialContributionsPaidAmount:
        kind === PORTFOLIO_TAX_LOT_KINDS.lifeInsuranceSocialContributionsPaid
          ? amount
          : null,
      taxableProductAmount:
        kind === PORTFOLIO_TAX_LOT_KINDS.lifeInsuranceProduct ? amount : null,
      taxRegime: normalizeLifeInsuranceTaxRegime(kind, typeValue),
    },
    rawData: record,
    rowIndex,
    status: PORTFOLIO_TAX_IMPORT_ROW_STATUSES.ready,
  };
}

function normalizeLifeInsuranceTaxLotKind(value: string) {
  const normalizedValue = normalizeCsvToken(value);

  if (normalizedValue.includes('prime') && normalizedValue.includes('avant')) {
    return PORTFOLIO_TAX_LOT_KINDS.lifeInsurancePre2017Premium;
  }

  if (
    normalizedValue.includes('prime') &&
    (normalizedValue.includes('apres') ||
      normalizedValue.includes('depuis') ||
      normalizedValue.includes('post'))
  ) {
    return PORTFOLIO_TAX_LOT_KINDS.lifeInsurancePost2017Premium;
  }

  if (
    normalizedValue.includes('produit') ||
    normalizedValue.includes('gain') ||
    normalizedValue.includes('interet')
  ) {
    return PORTFOLIO_TAX_LOT_KINDS.lifeInsuranceProduct;
  }

  if (
    normalizedValue.includes('prelevement') ||
    normalizedValue.includes('social')
  ) {
    return PORTFOLIO_TAX_LOT_KINDS.lifeInsuranceSocialContributionsPaid;
  }

  return null;
}

function normalizeLifeInsuranceProductType(value: string) {
  const normalizedValue = normalizeCsvToken(value);

  if (normalizedValue.includes('euro')) {
    return PORTFOLIO_TAX_LOT_PRODUCT_TYPES.euroFund;
  }

  if (
    normalizedValue.includes('unite') ||
    normalizedValue.includes('uc') ||
    normalizedValue.includes('support')
  ) {
    return PORTFOLIO_TAX_LOT_PRODUCT_TYPES.unitLinked;
  }

  return null;
}

function normalizeLifeInsuranceTaxRegime(
  kind: ReturnType<typeof normalizeLifeInsuranceTaxLotKind>,
  value: string,
) {
  const normalizedValue = normalizeCsvToken(value);

  if (kind === PORTFOLIO_TAX_LOT_KINDS.lifeInsurancePre2017Premium) {
    return PORTFOLIO_TAX_LOT_REGIMES.lifeInsurancePre2017;
  }

  if (
    kind === PORTFOLIO_TAX_LOT_KINDS.lifeInsuranceProduct &&
    (normalizedValue.includes('avant') || normalizedValue.includes('pre'))
  ) {
    return PORTFOLIO_TAX_LOT_REGIMES.lifeInsurancePre2017;
  }

  if (
    kind === PORTFOLIO_TAX_LOT_KINDS.lifeInsurancePost2017Premium ||
    kind === PORTFOLIO_TAX_LOT_KINDS.lifeInsuranceProduct
  ) {
    return PORTFOLIO_TAX_LOT_REGIMES.lifeInsurancePost2017;
  }

  if (kind === PORTFOLIO_TAX_LOT_KINDS.lifeInsuranceSocialContributionsPaid) {
    return PORTFOLIO_TAX_LOT_REGIMES.socialContributionsOnly;
  }

  return PORTFOLIO_TAX_LOT_REGIMES.unknown;
}
