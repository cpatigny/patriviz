/**
 * @fileoverview Display and preview helpers for staged account tax imports.
 */

import { LIFE_INSURANCE_PREMIUM_REGIME_CUTOFF_DISPLAY } from '@/lib/portfolio/tax/rules/portfolio-tax-rules';
import type {
  PortfolioTaxImportKind,
  PortfolioTaxImportRowStatus,
  PortfolioTaxImportStatus,
} from '@/lib/types/portfolio';
import type {
  PortfolioTaxImportBatchWithRows,
  PortfolioTaxImportRowSummary,
} from '@/lib/portfolio/tax/imports/portfolio-tax-import-repository';

export type TaxImportRowStatusCounts = Record<
  PortfolioTaxImportRowStatus,
  number
>;

export const TAX_IMPORT_ROW_STATUS_SUMMARY_ITEMS: Array<{
  label: string;
  status: PortfolioTaxImportRowStatus;
}> = [
  { label: 'prêtes', status: 'READY' },
  { label: 'en erreur', status: 'ERROR' },
  { label: 'appliquées', status: 'APPLIED' },
  { label: 'ignorées', status: 'IGNORED' },
  { label: 'en attente', status: 'PENDING' },
];

const TAX_IMPORT_OPERATION_LABELS: Record<string, string> = {
  CRYPTO_ACQUISITION: 'Acquisition',
  CRYPTO_CONVERSION: 'Conversion',
  CRYPTO_DISPOSAL: 'Cession',
  EMPLOYEE_SAVINGS_PAYMENT: 'Versement',
  EMPLOYEE_SAVINGS_PRODUCT: 'Produit',
  LIFE_INSURANCE_POST_2017_PREMIUM: 'Prime',
  LIFE_INSURANCE_PRE_2017_PREMIUM: 'Prime',
  LIFE_INSURANCE_PRODUCT: 'Produit taxable',
  LIFE_INSURANCE_SOCIAL_CONTRIBUTIONS_PAID: 'Prélèvements sociaux',
  SECURITY_ACQUISITION: 'Acquisition',
  SECURITY_DISPOSAL: 'Cession',
  TRANSFER_IN: 'Transfert entrant',
};

export function formatTaxImportKind(kind: PortfolioTaxImportKind) {
  if (kind === 'CRYPTO_CSV') return 'Import CSV crypto';
  if (kind === 'BROKERAGE_CSV') return 'Import CSV CTO';
  if (kind === 'EMPLOYEE_SAVINGS_CSV') return 'Import CSV épargne salariale';
  return 'Import CSV assurance-vie';
}

export function formatTaxImportStatus(status: PortfolioTaxImportStatus) {
  switch (status) {
    case 'APPLIED':
      return 'appliqué';
    case 'FAILED':
      return 'en erreur';
    case 'REJECTED':
      return 'ignoré';
    case 'STAGED':
      return 'à appliquer';
  }
}

export function formatTaxImportRowStatus(status: PortfolioTaxImportRowStatus) {
  switch (status) {
    case 'APPLIED':
      return 'appliquée';
    case 'ERROR':
      return 'en erreur';
    case 'IGNORED':
      return 'ignorée';
    case 'PENDING':
      return 'en attente';
    case 'READY':
      return 'prête';
  }
}

export function summarizeTaxImportRowStatuses(
  batch: PortfolioTaxImportBatchWithRows,
): TaxImportRowStatusCounts {
  return (
    batch.rowStatusCounts ?? summarizePreviewTaxImportRowStatuses(batch.rows)
  );
}

function summarizePreviewTaxImportRowStatuses(
  rows: readonly PortfolioTaxImportRowSummary[],
) {
  return rows.reduce<TaxImportRowStatusCounts>(
    (summary, row) => {
      summary[row.status] += 1;
      return summary;
    },
    { APPLIED: 0, ERROR: 0, IGNORED: 0, PENDING: 0, READY: 0 },
  );
}

export function hasReadyTaxImportRows(batch: PortfolioTaxImportBatchWithRows) {
  return summarizeTaxImportRowStatuses(batch).READY > 0;
}

export function hasOnlyReadyOrIgnoredTaxImportRows(
  batch: PortfolioTaxImportBatchWithRows,
) {
  const summary = summarizeTaxImportRowStatuses(batch);

  return summary.ERROR === 0 && summary.PENDING === 0;
}

export function formatTaxImportOperation(kind: string | null) {
  if (!kind) return '—';
  return TAX_IMPORT_OPERATION_LABELS[kind] ?? '—';
}

export function readNormalizedImportData(value: unknown) {
  if (!isRecord(value)) {
    return {
      acquiredAt: null,
      amount: null,
      costBasisAmount: null,
      feeAmount: null,
      globalAcquisitionCostAmount: null,
      globalPortfolioValueBeforeDisposalAmount: null,
      kind: null,
      positionLabel: null,
      productType: null,
      quantity: null,
      taxRegime: null,
      unitPrice: null,
      availableAt: null,
    };
  }
  const cryptoDisposalMetadata = readCryptoDisposalMetadata(value.metadata);

  return {
    acquiredAt: readStringValue(value.acquiredAt),
    amount: readStringValue(value.amount),
    costBasisAmount: readStringValue(value.costBasisAmount),
    feeAmount: readStringValue(value.feeAmount),
    globalAcquisitionCostAmount: readStringValue(
      cryptoDisposalMetadata?.globalAcquisitionCostAmount,
    ),
    globalPortfolioValueBeforeDisposalAmount: readStringValue(
      cryptoDisposalMetadata?.globalPortfolioValueBeforeDisposalAmount,
    ),
    kind: readStringValue(value.kind),
    positionLabel: readStringValue(value.positionLabel),
    productType: readStringValue(value.productType),
    quantity: readStringValue(value.quantity),
    taxRegime: readStringValue(value.taxRegime),
    unitPrice: readStringValue(value.unitPrice),
    availableAt: readStringValue(value.availableAt),
  };
}

export function formatTaxImportFiscalDetails(
  normalizedData: ReturnType<typeof readNormalizedImportData>,
) {
  if (normalizedData.kind === 'CRYPTO_DISPOSAL') {
    return formatCryptoDisposalTaxImportFiscalDetails(normalizedData);
  }

  return formatGenericTaxImportFiscalDetails(normalizedData);
}

function formatCryptoDisposalTaxImportFiscalDetails(
  normalizedData: ReturnType<typeof readNormalizedImportData>,
) {
  return [
    formatMissingCryptoDisposalPortfolioDetail(normalizedData),
    normalizedData.quantity ? `Quantité : ${normalizedData.quantity}` : null,
    normalizedData.unitPrice
      ? `Prix unitaire : ${normalizedData.unitPrice}`
      : null,
    normalizedData.globalAcquisitionCostAmount
      ? `Prix total d'acquisition : ${normalizedData.globalAcquisitionCostAmount}`
      : null,
    normalizedData.globalPortfolioValueBeforeDisposalAmount
      ? `Valeur avant cession : ${normalizedData.globalPortfolioValueBeforeDisposalAmount}`
      : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

function formatMissingCryptoDisposalPortfolioDetail(
  normalizedData: ReturnType<typeof readNormalizedImportData>,
) {
  if (
    normalizedData.kind !== 'CRYPTO_DISPOSAL' ||
    (normalizedData.globalAcquisitionCostAmount &&
      normalizedData.globalPortfolioValueBeforeDisposalAmount)
  ) {
    return null;
  }

  return 'Données crypto incomplètes : indiquez le prix total d’acquisition et la valeur du portefeuille avant cession pour éviter une estimation partielle';
}

function formatGenericTaxImportFiscalDetails(
  normalizedData: ReturnType<typeof readNormalizedImportData>,
) {
  const details = [
    formatMissingTransferInCostBasisDetail(normalizedData),
    normalizedData.quantity ? `Quantité : ${normalizedData.quantity}` : null,
    normalizedData.unitPrice
      ? `Prix unitaire : ${normalizedData.unitPrice}`
      : null,
    normalizedData.availableAt
      ? `Disponible le : ${normalizedData.availableAt}`
      : null,
    normalizedData.taxRegime
      ? `Régime : ${formatTaxImportRegime(normalizedData.taxRegime)}`
      : null,
    normalizedData.productType
      ? `Support : ${formatTaxImportProductType(normalizedData.productType)}`
      : null,
  ].filter(Boolean);

  return details.length > 0 ? details.join(' · ') : '—';
}

function formatMissingTransferInCostBasisDetail(
  normalizedData: ReturnType<typeof readNormalizedImportData>,
) {
  if (normalizedData.kind !== 'TRANSFER_IN' || normalizedData.costBasisAmount) {
    return null;
  }

  return 'PRU manquant : ce transfert entrant rendra l’estimation fiscale partielle';
}

function formatTaxImportRegime(taxRegime: string) {
  switch (taxRegime) {
    case 'CAPITAL_GAINS':
      return 'plus-values';
    case 'DEDUCTED_CONTRIBUTION':
      return 'versements déduits';
    case 'EMPLOYEE_SAVINGS_LOCKED':
      return 'épargne salariale bloquée';
    case 'EXEMPT':
      return 'exonéré';
    case 'LIFE_INSURANCE_POST_2017':
      return `assurance-vie depuis ${LIFE_INSURANCE_PREMIUM_REGIME_CUTOFF_DISPLAY}`;
    case 'LIFE_INSURANCE_PRE_2017':
      return `assurance-vie avant ${LIFE_INSURANCE_PREMIUM_REGIME_CUTOFF_DISPLAY}`;
    case 'NON_DEDUCTED_CONTRIBUTION':
      return 'versements non déduits';
    case 'PFU':
      return 'PFU';
    case 'SOCIAL_CONTRIBUTIONS_ONLY':
      return 'prélèvements sociaux seuls';
    case 'UNKNOWN':
      return 'inconnu';
    default:
      return taxRegime;
  }
}

function formatTaxImportProductType(productType: string) {
  switch (productType) {
    case 'CRYPTO_ASSET':
      return 'crypto';
    case 'EMPLOYEE_SAVINGS_UNIT':
      return 'épargne salariale';
    case 'EURO_FUND':
      return 'fonds euros';
    case 'FUND':
      return 'fonds';
    case 'RETIREMENT_COMPARTMENT':
      return 'compartiment retraite';
    case 'SECURITY':
      return 'titres';
    case 'UNIT_LINKED':
      return 'unités de compte';
    case 'CASH':
      return 'espèces';
    case 'OTHER':
      return 'autre';
    default:
      return productType;
  }
}

function readCryptoDisposalMetadata(value: unknown) {
  if (!isRecord(value) || !isRecord(value.cryptoDisposal)) {
    return null;
  }

  return value.cryptoDisposal;
}

function readStringValue(value: unknown) {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}
