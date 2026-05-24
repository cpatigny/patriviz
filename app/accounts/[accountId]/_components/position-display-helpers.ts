/**
 * @fileoverview Pure display helpers for account position rows.
 */

import { PORTFOLIO_POSITION_ASSET_TYPES } from '@/lib/constants/portfolio';
import type { PortfolioPositionHoldingSummary } from '@/lib/types/portfolio';
import { type PortfolioPositionMetricsSummary } from '@/lib/portfolio/portfolio-position-metrics';

import {
  formatCurrency,
  formatDate,
  formatQuantity,
} from './account-detail-formatters';

const POSITION_WEIGHT_FORMATTER = new Intl.NumberFormat('fr-FR', {
  maximumFractionDigits: 1,
  minimumFractionDigits: 0,
  style: 'percent',
});

const POSITION_RETURN_FORMATTER = new Intl.NumberFormat('fr-FR', {
  maximumFractionDigits: 1,
  minimumFractionDigits: 0,
  signDisplay: 'exceptZero',
  style: 'percent',
});

export type PositionMetadataItem = {
  label: string;
  value: string;
};

/**
 * Returns asset-type-specific metadata rows for a position.
 *
 * @param position Position whose metadata should be displayed.
 * @param currency Account currency used for monetary metadata.
 * @returns Non-empty display metadata rows.
 */
export function getPositionTypeMetadataItems(
  position: PortfolioPositionHoldingSummary,
  currency: string,
) {
  if (position.assetType === PORTFOLIO_POSITION_ASSET_TYPES.scpi) {
    return getScpiPositionMetadataItems(position, currency);
  }

  if (position.assetType === PORTFOLIO_POSITION_ASSET_TYPES.bond) {
    return getBondPositionMetadataItems(position, currency);
  }

  return position.assetType === PORTFOLIO_POSITION_ASSET_TYPES.crypto
    ? getCryptoPositionMetadataItems(position)
    : getFundPositionMetadataItems(position);
}

/**
 * Creates one metadata item when a value is present.
 *
 * @param label Row label.
 * @param value Optional display value.
 * @returns Metadata item or null when the value is empty.
 */
export function createPositionMetadataItem(
  label: string,
  value: string | null | undefined,
): PositionMetadataItem | null {
  return value ? { label, value } : null;
}

/**
 * Narrows nullable metadata items after optional rows are built.
 *
 * @param item Candidate metadata row.
 * @returns True when the item can be displayed.
 */
export function isPositionMetadataItem(
  item: PositionMetadataItem | null,
): item is PositionMetadataItem {
  return item !== null;
}

/**
 * Formats the value followed for one position.
 *
 * @param position Position whose holding value should be displayed.
 * @param currency Account currency.
 * @returns Human-readable holding amount or quantity.
 */
export function formatPositionFollowedValue(
  position: PortfolioPositionHoldingSummary,
  currency: string,
) {
  if (position.holdingMetric === 'AMOUNT') {
    const formattedAmount = formatCurrency(position.holdingValue, currency);

    return isInvestedAmountPosition(position)
      ? `${formattedAmount} investis`
      : formattedAmount;
  }

  const formattedQuantity = formatQuantity(position.holdingValue);

  if (position.assetType === PORTFOLIO_POSITION_ASSET_TYPES.stock) {
    return `${formattedQuantity} titres`;
  }

  if (position.assetType === PORTFOLIO_POSITION_ASSET_TYPES.etf) {
    return `${formattedQuantity} parts`;
  }

  if (position.assetType === PORTFOLIO_POSITION_ASSET_TYPES.scpi) {
    return `${formattedQuantity} parts`;
  }

  if (position.assetType === PORTFOLIO_POSITION_ASSET_TYPES.bond) {
    return `${formattedQuantity} obligations`;
  }

  if (position.assetType === PORTFOLIO_POSITION_ASSET_TYPES.crypto) {
    return position.symbol
      ? `${formattedQuantity} ${position.symbol}`
      : formattedQuantity;
  }

  return formattedQuantity;
}

export function formatPositionWeight(
  metrics: PortfolioPositionMetricsSummary | null,
) {
  return metrics?.weight === null || metrics?.weight === undefined
    ? '—'
    : POSITION_WEIGHT_FORMATTER.format(metrics.weight);
}

export function formatPositionAverageCost(
  metrics: PortfolioPositionMetricsSummary | null,
  currency: string,
) {
  return metrics?.averageCost === null || metrics?.averageCost === undefined
    ? '—'
    : formatCurrency(metrics.averageCost.toFixed(4), currency);
}

export function formatPositionReturn(value: number | null | undefined) {
  return value === null || value === undefined
    ? '—'
    : POSITION_RETURN_FORMATTER.format(value);
}

export function getSignedAmountClassName(value: number | null) {
  if (value === null || value === 0) {
    return 'text-white';
  }

  return value > 0 ? 'text-emerald-300' : 'text-red-300';
}

export function formatPositionInternalRateOfReturn(
  metrics: PortfolioPositionMetricsSummary | null | undefined,
) {
  if (!metrics || metrics.internalRateOfReturn === null) {
    return '—';
  }

  return POSITION_RETURN_FORMATTER.format(metrics.internalRateOfReturn);
}

export function formatPositionOneYearInternalRateOfReturn(
  metrics: PortfolioPositionMetricsSummary | null | undefined,
) {
  if (!metrics || metrics.internalRateOfReturnOneYear === null) {
    return '—';
  }

  return POSITION_RETURN_FORMATTER.format(metrics.internalRateOfReturnOneYear);
}

/**
 * Identifies zero-value positions with historical activity.
 *
 * @param position Position to inspect.
 * @returns True when the position appears sold or cleared.
 */
export function isSoldOrClearedPosition(
  position: PortfolioPositionHoldingSummary,
) {
  return (
    (position.hasLinkedHistory || position.hasHoldingHistory === true) &&
    Number(position.holdingValue) === 0
  );
}

function getScpiPositionMetadataItems(
  position: PortfolioPositionHoldingSummary,
  currency: string,
) {
  return [
    createPositionMetadataItem(
      'Souscription',
      position.scpiSharePrice
        ? formatCurrency(position.scpiSharePrice, currency)
        : null,
    ),
    createPositionMetadataItem(
      'Retrait',
      position.scpiWithdrawalPrice
        ? formatCurrency(position.scpiWithdrawalPrice, currency)
        : null,
    ),
  ].filter(isPositionMetadataItem);
}

function getBondPositionMetadataItems(
  position: PortfolioPositionHoldingSummary,
  currency: string,
) {
  return [
    createPositionMetadataItem('Émetteur', position.bondIssuer),
    createPositionMetadataItem(
      'Nominal',
      position.bondNominalValue
        ? formatCurrency(position.bondNominalValue, currency)
        : null,
    ),
    createPositionMetadataItem(
      'Coupon',
      position.bondCouponRate ? formatRate(position.bondCouponRate) : null,
    ),
    createPositionMetadataItem(
      'Échéance',
      position.bondMaturityDate ? formatDate(position.bondMaturityDate) : null,
    ),
  ].filter(isPositionMetadataItem);
}

function getCryptoPositionMetadataItems(
  position: PortfolioPositionHoldingSummary,
) {
  return [
    createPositionMetadataItem('Réseau', position.cryptoNetwork),
    createPositionMetadataItem('Plateforme', position.cryptoCustody),
  ].filter(isPositionMetadataItem);
}

function getFundPositionMetadataItems(
  position: PortfolioPositionHoldingSummary,
) {
  return [
    createPositionMetadataItem('Société de gestion', position.fundProvider),
    createPositionMetadataItem('Classe / support', position.fundShareClass),
  ].filter(isPositionMetadataItem);
}

function formatRate(value: string) {
  return `${Number(value).toLocaleString('fr-FR', {
    maximumFractionDigits: 4,
    minimumFractionDigits: 0,
  })} %`;
}

function isInvestedAmountPosition(position: PortfolioPositionHoldingSummary) {
  return (
    position.assetType === PORTFOLIO_POSITION_ASSET_TYPES.fund ||
    position.assetType === PORTFOLIO_POSITION_ASSET_TYPES.opcvm ||
    position.assetType === PORTFOLIO_POSITION_ASSET_TYPES.sicav ||
    position.assetType === PORTFOLIO_POSITION_ASSET_TYPES.fcp ||
    position.assetType === PORTFOLIO_POSITION_ASSET_TYPES.euroFund
  );
}
