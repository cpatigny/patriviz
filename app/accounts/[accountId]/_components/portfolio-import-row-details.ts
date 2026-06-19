/**
 * @fileoverview Row detail formatting for the account CSV import preview.
 */

import {
  PORTFOLIO_IMPORT_KINDS,
  PORTFOLIO_POSITION_ASSET_TYPE_LABELS,
} from '@/lib/constants/portfolio';
import {
  formatFullUtcDate,
  formatMoneyCurrency,
  formatPortfolioQuantity,
} from '@/lib/formatters/money';
import type {
  PortfolioImportKind,
  PortfolioPositionAssetType,
} from '@/lib/types/portfolio';

export function getImportRowDetailItems(
  kind: PortfolioImportKind,
  rawData: Record<string, string>,
) {
  if (kind === PORTFOLIO_IMPORT_KINDS.valuationsCsv) {
    return compactImportDetails([
      createImportDetail(
        'Date',
        formatImportDate(readRawData(rawData, 'date')),
      ),
      createImportDetail('Support', readRawData(rawData, 'position_label')),
      createImportDetail('ISIN', readRawData(rawData, 'isin')),
      createImportDetail('Code', readRawData(rawData, 'symbol')),
      createImportDetail(
        'Valeur',
        formatImportMoney(
          readRawData(rawData, 'value'),
          readRawData(rawData, 'currency'),
        ),
      ),
    ]);
  }

  if (kind === PORTFOLIO_IMPORT_KINDS.positionsCsv) {
    return compactImportDetails([
      createImportDetail('Support', readRawData(rawData, 'position_label')),
      createImportDetail(
        'Type',
        formatImportAssetType(readRawData(rawData, 'asset_type')),
      ),
      createImportDetail('Code', readRawData(rawData, 'symbol')),
      createImportDetail('ISIN', readRawData(rawData, 'isin')),
      createImportDetail('Gestionnaire', readRawData(rawData, 'fund_provider')),
      createImportDetail(
        'Part du fonds',
        readRawData(rawData, 'fund_share_class'),
      ),
      createImportDetail('Notes', readRawData(rawData, 'notes')),
      createImportDetail(
        'Prix de part SCPI',
        formatImportMoney(readRawData(rawData, 'scpi_share_price'), 'EUR'),
      ),
      createImportDetail(
        'Prix de retrait SCPI',
        formatImportMoney(readRawData(rawData, 'scpi_withdrawal_price'), 'EUR'),
      ),
      createImportDetail('Émetteur', readRawData(rawData, 'bond_issuer')),
      createImportDetail(
        'Valeur nominale',
        formatImportMoney(readRawData(rawData, 'bond_nominal_value'), 'EUR'),
      ),
      createImportDetail(
        'Taux du coupon',
        readRawData(rawData, 'bond_coupon_rate'),
      ),
      createImportDetail(
        'Échéance',
        formatImportDate(readRawData(rawData, 'bond_maturity_date')),
      ),
      createImportDetail(
        'Réseau crypto',
        readRawData(rawData, 'crypto_network'),
      ),
      createImportDetail(
        'Lieu de conservation',
        readRawData(rawData, 'crypto_custody'),
      ),
    ]);
  }

  return compactImportDetails([
    createImportDetail(
      'Date (date)',
      formatImportDate(readRawData(rawData, 'date')),
    ),
    createImportDetail(
      'Type d’opération (type)',
      formatImportTransactionType(readRawData(rawData, 'type')),
    ),
    createImportDetail(
      'Support (position_label)',
      readRawData(rawData, 'position_label'),
    ),
    createImportDetail('ISIN (isin)', readRawData(rawData, 'isin')),
    createImportDetail('Symbole (symbol)', readRawData(rawData, 'symbol')),
    createImportDetail(
      'Quantité (quantity)',
      formatImportQuantity(readRawData(rawData, 'quantity')),
    ),
    createImportDetail(
      'Prix unitaire (unit_price)',
      formatImportMoney(
        readRawData(rawData, 'unit_price'),
        readRawData(rawData, 'currency'),
      ),
    ),
    createImportDetail(
      'Montant (gross_amount)',
      formatImportMoney(
        readRawData(rawData, 'gross_amount'),
        readRawData(rawData, 'currency'),
      ),
    ),
    createImportDetail(
      'Frais (fees)',
      formatImportMoney(
        readRawData(rawData, 'fees'),
        readRawData(rawData, 'currency'),
      ),
    ),
    createImportDetail(
      'Description (description)',
      readRawData(rawData, 'description'),
    ),
    createImportDetail(
      'Référence d’import (external_id)',
      readRawData(rawData, 'external_id'),
    ),
  ]);
}

function createImportDetail(label: string, value: string | null) {
  return value ? { label, value } : null;
}

function compactImportDetails(
  details: Array<{ label: string; value: string } | null>,
) {
  return details.filter(
    (detail): detail is { label: string; value: string } => detail !== null,
  );
}

function readRawData(rawData: Record<string, string>, key: string) {
  return rawData[key]?.trim() ?? '';
}

function formatImportDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return value || null;
  }

  return formatFullUtcDate(new Date(`${value}T00:00:00.000Z`));
}

function formatImportMoney(value: string, currency: string) {
  const normalizedValue = value.trim().replace(',', '.');

  if (!normalizedValue || !/^\d+(?:\.\d+)?$/.test(normalizedValue)) {
    return value || null;
  }

  return formatMoneyCurrency(normalizedValue, currency || 'EUR');
}

function formatImportQuantity(value: string) {
  const normalizedValue = value.trim().replace(',', '.');

  if (!normalizedValue || !/^\d+(?:\.\d+)?$/.test(normalizedValue)) {
    return value || null;
  }

  return formatPortfolioQuantity(normalizedValue);
}

function formatImportTransactionType(value: string) {
  const transactionTypeLabels: Record<string, string> = {
    ACHAT: 'Achat',
    BUY: 'Achat',
    DIVIDEND: 'Dividende',
    DIVIDENDE: 'Dividende',
    FEE: 'Frais',
    FRAIS: 'Frais',
    RETRAIT: 'Retrait',
    SELL: 'Vente',
    SOLDE_INITIAL: 'Position initiale',
    SOLDEINITIAL: 'Position initiale',
    VENTE: 'Vente',
    VERSEMENT: 'Versement',
  };

  return transactionTypeLabels[value.trim().toUpperCase()] ?? (value || null);
}

function formatImportAssetType(value: string) {
  const normalizedValue = value.trim().toUpperCase();

  if (!normalizedValue) {
    return null;
  }

  if (isPortfolioPositionAssetType(normalizedValue)) {
    return `${normalizedValue} (${PORTFOLIO_POSITION_ASSET_TYPE_LABELS[normalizedValue]})`;
  }

  return value;
}

function isPortfolioPositionAssetType(
  value: string,
): value is PortfolioPositionAssetType {
  return Object.hasOwn(PORTFOLIO_POSITION_ASSET_TYPE_LABELS, value);
}
