/**
 * @fileoverview CSV parsers that normalize broker and platform fiscal exports
 * into staged portfolio tax import rows.
 */

import { parse } from 'csv-parse/sync';

import {
  PORTFOLIO_TAX_IMPORT_ROW_STATUSES,
  PORTFOLIO_TAX_LOT_KINDS,
  PORTFOLIO_TAX_LOT_PRODUCT_TYPES,
  PORTFOLIO_TAX_LOT_REGIMES,
} from '@/lib/constants/portfolio';
import type { PortfolioTaxImportRowInput } from './portfolio-tax-import-repository';
import { getCryptoDisposalImportValidationError } from './crypto-tax-import-validation';

type CsvRecord = Record<string, string>;

export type ParsePortfolioTaxCsvInput = {
  delimiter?: ',' | ';';
  text: string;
};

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

/**
 * Parses a life-insurance fiscal-history CSV into import staging rows.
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

function parseCsvRecords(input: ParsePortfolioTaxCsvInput): CsvRecord[] {
  return parse(input.text, {
    bom: true,
    columns: true,
    delimiter: input.delimiter ?? detectCsvDelimiter(input.text),
    relax_column_count: true,
    skip_empty_lines: true,
    trim: true,
  });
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

function normalizeCryptoTaxImportRecord(
  record: CsvRecord,
  rowIndex: number,
): PortfolioTaxImportRowInput {
  const acquiredAt = normalizeDate(readCsvValue(record, 'date'));
  const amount = normalizeMoney(readCsvValue(record, 'montant'));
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

  const feeAmount = normalizeMoney(readCsvValue(record, 'frais'));
  const globalAcquisitionCostAmount = normalizeMoney(
    readCsvValue(record, 'prix total acquisition portefeuille'),
  );
  const globalPortfolioValueBeforeDisposalAmount = normalizeMoney(
    readCsvValue(record, 'valeur portefeuille avant cession'),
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
    notes: readCsvValue(record, 'note') || null,
    positionLabel: readCsvValue(record, 'position') || null,
    productType: PORTFOLIO_TAX_LOT_PRODUCT_TYPES.cryptoAsset,
    taxRegime:
      kind === PORTFOLIO_TAX_LOT_KINDS.cryptoConversion
        ? PORTFOLIO_TAX_LOT_REGIMES.unknown
        : PORTFOLIO_TAX_LOT_REGIMES.capitalGains,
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

function normalizeBrokerageTaxImportRecord(
  record: CsvRecord,
  rowIndex: number,
): PortfolioTaxImportRowInput {
  const acquiredAt = normalizeDate(readCsvValue(record, 'date'));
  const amount = normalizeMoney(readCsvValue(record, 'montant'));
  const kind = normalizeBrokerageTaxLotKind(readCsvValue(record, 'type'));

  if (!acquiredAt || !amount || !kind) {
    return {
      errorMessage: 'Ligne CTO invalide : date, type ou montant non reconnu.',
      rawData: record,
      rowIndex,
      status: PORTFOLIO_TAX_IMPORT_ROW_STATUSES.error,
    };
  }

  const explicitCostBasisAmount = normalizeMoney(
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
      feeAmount: normalizeMoney(readCsvValue(record, 'frais')),
      kind,
      notes: readCsvValue(record, 'note') || null,
      positionLabel: readCsvValue(record, 'position') || null,
      productType: PORTFOLIO_TAX_LOT_PRODUCT_TYPES.security,
      taxRegime: PORTFOLIO_TAX_LOT_REGIMES.capitalGains,
    },
    rawData: record,
    rowIndex,
    status: PORTFOLIO_TAX_IMPORT_ROW_STATUSES.ready,
  };
}

function normalizeLifeInsuranceTaxImportRecord(
  record: CsvRecord,
  rowIndex: number,
): PortfolioTaxImportRowInput {
  const acquiredAt = normalizeDate(readCsvValue(record, 'date'));
  const amount = normalizeMoney(readCsvValue(record, 'montant'));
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

function normalizeEmployeeSavingsTaxImportRecord(
  record: CsvRecord,
  rowIndex: number,
): PortfolioTaxImportRowInput {
  const acquiredAt = normalizeDate(readCsvValue(record, 'date'));
  const amount = normalizeMoney(readCsvValue(record, 'montant'));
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

  const availableAt = normalizeDate(
    readFirstCsvValue(record, [
      'date de disponibilité',
      'disponible le',
      'disponibilité',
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
      notes: readCsvValue(record, 'note') || null,
      positionLabel: readCsvValue(record, 'position') || null,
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

function normalizeCryptoTaxLotKind(value: string) {
  const normalizedValue = value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

  if (normalizedValue.includes('acquisition') || normalizedValue === 'achat') {
    return PORTFOLIO_TAX_LOT_KINDS.cryptoAcquisition;
  }

  if (normalizedValue.includes('cession') || normalizedValue === 'vente') {
    return PORTFOLIO_TAX_LOT_KINDS.cryptoDisposal;
  }

  if (normalizedValue.includes('conversion')) {
    return PORTFOLIO_TAX_LOT_KINDS.cryptoConversion;
  }

  return null;
}

function normalizeBrokerageTaxLotKind(value: string) {
  const normalizedValue = value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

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

function normalizeLifeInsuranceTaxLotKind(value: string) {
  const normalizedValue = value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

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

function normalizeEmployeeSavingsTaxLotKind(value: string) {
  const normalizedValue = value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

  if (
    normalizedValue.includes('versement') ||
    normalizedValue.includes('abondement') ||
    normalizedValue.includes('participation') ||
    normalizedValue.includes('interessement')
  ) {
    return PORTFOLIO_TAX_LOT_KINDS.employeeSavingsPayment;
  }

  if (
    normalizedValue.includes('produit') ||
    normalizedValue.includes('gain') ||
    normalizedValue.includes('plus-value') ||
    normalizedValue.includes('interet')
  ) {
    return PORTFOLIO_TAX_LOT_KINDS.employeeSavingsProduct;
  }

  return null;
}

function normalizeLifeInsuranceProductType(value: string) {
  const normalizedValue = value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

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
  const normalizedValue = value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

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

function normalizeDate(value: string) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return value;
  }

  const frenchDateMatch = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);

  if (!frenchDateMatch) {
    return null;
  }

  const [, day, month, year] = frenchDateMatch;

  return `${year}-${month}-${day}`;
}

function normalizeMoney(value: string) {
  if (!value) {
    return null;
  }

  const normalizedValue = value.replace(/\s/g, '').replace(',', '.');

  return /^\d+(\.\d{1,2})?$/.test(normalizedValue)
    ? Number(normalizedValue).toFixed(2)
    : null;
}

function moneyStringToCents(value: string | null | undefined) {
  if (!value) {
    return null;
  }

  return Math.round(Number(value) * 100);
}

function readCsvValue(record: CsvRecord, header: string) {
  const entry = Object.entries(record).find(
    ([key]) => normalizeHeader(key) === normalizeHeader(header),
  );

  return entry?.[1]?.trim() ?? '';
}

function readFirstCsvValue(record: CsvRecord, headers: readonly string[]) {
  for (const header of headers) {
    const value = readCsvValue(record, header);

    if (value) {
      return value;
    }
  }

  return '';
}

function normalizeHeader(value: string) {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();
}
