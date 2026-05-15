/**
 * @fileoverview Dashboard allocation by practical asset family.
 */

import { PORTFOLIO_POSITION_ASSET_TYPES } from '@/lib/constants/portfolio';
import { calculateLatestPortfolioPositionValuations } from '@/lib/portfolio/portfolio-valuations';
import type {
  PortfolioPositionAssetType,
  PortfolioPositionSummary,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';

import {
  DashboardAllocationListCard,
  type DashboardAllocationListRow,
} from './dashboard-allocation-list-card';

type AssetTypeAllocationCardProps = {
  currency: string;
  positions: readonly PortfolioPositionSummary[];
  valuationSnapshots: readonly PortfolioValuationSnapshotSummary[];
};

type AssetTypeAllocationFamily =
  | 'bonds'
  | 'crypto'
  | 'euroFunds'
  | 'etf'
  | 'funds'
  | 'other'
  | 'realEstate'
  | 'stocks';

const ASSET_TYPE_ALLOCATION_LABELS = {
  bonds: 'Obligations',
  crypto: 'Crypto',
  euroFunds: 'Fonds euros',
  etf: 'ETF',
  funds: 'Fonds',
  other: 'Autres',
  realEstate: 'Immobilier papier',
  stocks: 'Actions',
} as const satisfies Record<AssetTypeAllocationFamily, string>;

const ASSET_TYPE_ALLOCATION_DETAILS = {
  bonds: 'Titres obligataires',
  crypto: 'Actifs numériques',
  euroFunds: 'Supports en euros',
  etf: 'Trackers indiciels',
  funds: 'Fonds, OPCVM, SICAV, FCP',
  other: 'Positions atypiques hors liquidités',
  realEstate: 'SCPI',
  stocks: 'Actions cotées',
} as const satisfies Record<AssetTypeAllocationFamily, string>;

/**
 * Shows the latest valued positions grouped by practical asset family.
 *
 * @param currency Currency used by dashboard valuations.
 * @param positions Active positions included in dashboard calculations.
 * @param valuationSnapshots Valuation snapshots attached to active positions.
 * @returns Ranked allocation card by asset family.
 */
export function AssetTypeAllocationCard({
  currency,
  positions,
  valuationSnapshots,
}: AssetTypeAllocationCardProps) {
  const allocationRows = getAssetTypeAllocationRows(
    positions,
    valuationSnapshots,
  );
  const allocatedTotal = allocationRows.reduce(
    (total, row) => total + row.totalValue,
    0,
  );

  return (
    <DashboardAllocationListCard
      currency={currency}
      description={
        <>
          Dernière valeur connue de vos positions, regroupée par grande famille
          d’actifs hors liquidités.
        </>
      }
      emptyDescription="Ajoutez des valorisations sur vos positions pour voir leur répartition par type d’actif."
      listLabel="Types d’actifs dans la répartition"
      rows={allocationRows}
      title="Valeur par type d’actif"
      totalLabel="Total investi"
      totalValue={allocatedTotal}
    />
  );
}

function getAssetTypeAllocationRows(
  positions: readonly PortfolioPositionSummary[],
  valuationSnapshots: readonly PortfolioValuationSnapshotSummary[],
): DashboardAllocationListRow[] {
  const latestValuations = calculateLatestPortfolioPositionValuations(
    positions,
    valuationSnapshots,
  );
  const totalsByFamily = new Map<AssetTypeAllocationFamily, number>();

  for (const position of positions) {
    if (position.assetType === PORTFOLIO_POSITION_ASSET_TYPES.cash) {
      continue;
    }

    const latestValuation = latestValuations.get(position.id);
    const latestValue = Number(latestValuation?.value ?? 0);

    if (latestValue <= 0) {
      continue;
    }

    const family = getAssetTypeAllocationFamily(position.assetType);
    totalsByFamily.set(family, (totalsByFamily.get(family) ?? 0) + latestValue);
  }

  const allocatedTotal = totalValueOfAssetFamilies(totalsByFamily);

  if (allocatedTotal <= 0) {
    return [];
  }

  return [...totalsByFamily.entries()]
    .map(([family, totalValue]) => ({
      detail: ASSET_TYPE_ALLOCATION_DETAILS[family],
      id: family,
      label: ASSET_TYPE_ALLOCATION_LABELS[family],
      percentage: (totalValue / allocatedTotal) * 100,
      totalValue,
    }))
    .sort(
      (left, right) =>
        right.totalValue - left.totalValue ||
        left.label.localeCompare(right.label),
    );
}

function totalValueOfAssetFamilies(
  totalsByFamily: ReadonlyMap<AssetTypeAllocationFamily, number>,
) {
  return [...totalsByFamily.values()].reduce(
    (total, value) => total + value,
    0,
  );
}

function getAssetTypeAllocationFamily(
  assetType: PortfolioPositionAssetType,
): AssetTypeAllocationFamily {
  if (assetType === PORTFOLIO_POSITION_ASSET_TYPES.stock) {
    return 'stocks';
  }

  if (assetType === PORTFOLIO_POSITION_ASSET_TYPES.etf) {
    return 'etf';
  }

  if (
    assetType === PORTFOLIO_POSITION_ASSET_TYPES.fund ||
    assetType === PORTFOLIO_POSITION_ASSET_TYPES.opcvm ||
    assetType === PORTFOLIO_POSITION_ASSET_TYPES.sicav ||
    assetType === PORTFOLIO_POSITION_ASSET_TYPES.fcp
  ) {
    return 'funds';
  }

  if (assetType === PORTFOLIO_POSITION_ASSET_TYPES.euroFund) {
    return 'euroFunds';
  }

  if (assetType === PORTFOLIO_POSITION_ASSET_TYPES.scpi) {
    return 'realEstate';
  }

  if (assetType === PORTFOLIO_POSITION_ASSET_TYPES.bond) {
    return 'bonds';
  }

  if (assetType === PORTFOLIO_POSITION_ASSET_TYPES.crypto) {
    return 'crypto';
  }

  return 'other';
}
