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
  normalizeCsvPositiveMoney,
  normalizeCsvToken,
  parseCsvRecords,
  readCsvDateValue,
  readCsvMoneyValue,
  readCsvNoteValue,
  readCsvPositionValue,
  readCsvTypeValue,
  readFirstCsvValue,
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
  const acquiredAt = normalizeCsvDate(readCsvDateValue(record));
  const amount = normalizeCsvPositiveMoney(readCsvMoneyValue(record));
  const typeValue = readCsvTypeValue(record);
  const kind = normalizeLifeInsuranceTaxLotKind(typeValue);

  if (!acquiredAt || !amount || !kind) {
    return {
      errorMessage: getInvalidLifeInsuranceRequiredFieldsMessage({
        acquiredAt,
        amount,
        kind,
      }),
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
      notes: readCsvNoteValue(record) || null,
      positionLabel: readCsvPositionValue(record) || null,
      productType: normalizeLifeInsuranceProductType(
        readFirstCsvValue(record, ['support', 'asset type', 'wrapper asset']),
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

function getInvalidLifeInsuranceRequiredFieldsMessage(input: {
  acquiredAt: string | null;
  amount: string | null;
  kind: ReturnType<typeof normalizeLifeInsuranceTaxLotKind>;
}) {
  if (!input.acquiredAt) {
    return 'Ligne assurance-vie invalide : vérifiez la date (date), au format AAAA-MM-JJ ou JJ/MM/AAAA.';
  }

  if (!input.kind) {
    return 'Ligne assurance-vie invalide : vérifiez le type (type), par exemple Prime, Produit, Rachat ou Prélèvement social.';
  }

  if (!input.amount) {
    return 'Ligne assurance-vie invalide : le montant (montant/amount) doit être strictement positif.';
  }

  return 'Ligne assurance-vie invalide : vérifiez date (date), type (type) et montant (montant/amount).';
}

function normalizeLifeInsuranceTaxLotKind(value: string) {
  const normalizedValue = normalizeCsvToken(value);
  const compactValue = normalizedValue.replace(/[\s_-]/g, '');

  if (isLifeInsurancePre2017PremiumType(normalizedValue, compactValue)) {
    return PORTFOLIO_TAX_LOT_KINDS.lifeInsurancePre2017Premium;
  }

  if (isLifeInsurancePost2017PremiumType(normalizedValue, compactValue)) {
    return PORTFOLIO_TAX_LOT_KINDS.lifeInsurancePost2017Premium;
  }

  if (isLifeInsuranceProductType(normalizedValue, compactValue)) {
    return PORTFOLIO_TAX_LOT_KINDS.lifeInsuranceProduct;
  }

  if (isLifeInsuranceSocialContributionType(normalizedValue, compactValue)) {
    return PORTFOLIO_TAX_LOT_KINDS.lifeInsuranceSocialContributionsPaid;
  }

  return null;
}

function isLifeInsurancePre2017PremiumType(
  normalizedValue: string,
  compactValue: string,
) {
  return (
    hasLifeInsurancePremiumToken(normalizedValue) &&
    (normalizedValue.includes('avant') || compactValue.includes('pre2017'))
  );
}

function isLifeInsurancePost2017PremiumType(
  normalizedValue: string,
  compactValue: string,
) {
  return (
    hasLifeInsurancePremiumToken(normalizedValue) &&
    (hasAnyLifeInsuranceTypeToken(normalizedValue, [
      'apres',
      'depuis',
      'post',
    ]) ||
      compactValue.includes('post2017'))
  );
}

function isLifeInsuranceProductType(
  normalizedValue: string,
  compactValue: string,
) {
  return (
    hasAnyLifeInsuranceTypeToken(normalizedValue, [
      'produit',
      'gain',
      'interet',
      'plus value',
    ]) || compactValue.includes('plusvalue')
  );
}

function isLifeInsuranceSocialContributionType(
  normalizedValue: string,
  compactValue: string,
) {
  return (
    hasAnyLifeInsuranceTypeToken(normalizedValue, [
      'prelevement',
      'social',
      'csg',
    ]) || compactValue === 'ps'
  );
}

function hasLifeInsurancePremiumToken(normalizedValue: string) {
  return hasAnyLifeInsuranceTypeToken(normalizedValue, ['prime', 'versement']);
}

function hasAnyLifeInsuranceTypeToken(
  normalizedValue: string,
  tokens: readonly string[],
) {
  return tokens.some((token) => normalizedValue.includes(token));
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
