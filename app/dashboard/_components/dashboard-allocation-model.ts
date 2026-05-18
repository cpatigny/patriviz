/**
 * @fileoverview Display-row builders for dashboard allocation cards.
 */

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_POSITION_ASSET_TYPES,
} from '@/lib/constants/portfolio';
import type { ChartConfig } from '@/components/ui/chart';
import { calculateLatestPortfolioPositionValuations } from '@/lib/portfolio/portfolio-valuations';
import type {
  PortfolioAccountKind,
  PortfolioAccountValuationFamily,
  PortfolioPositionAssetType,
  PortfolioPositionSummary,
  PortfolioValuationSnapshotSummary,
  PortfolioWealthValuationTimelinePoint,
} from '@/lib/types/portfolio';

import type { DashboardAllocationListRow } from './dashboard-allocation-list-card';

export type DashboardAccountAllocationData = {
  hasValuationData: boolean;
  rows: DashboardAllocationListRow[];
  totalValue: number;
};

export type DashboardAccountTypeAllocationFamily =
  | 'bankSavings'
  | 'brokerage'
  | 'crypto'
  | 'employeeSavings'
  | 'lifeInsurance'
  | 'retirement';

export type DashboardAccountTypeAllocationRow = {
  color: string;
  detail: string;
  family: DashboardAccountTypeAllocationFamily;
  label: string;
  percentage: number;
  totalValue: number;
};

export type DashboardAccountTypeAllocationData = {
  hasValuationData: boolean;
  rows: DashboardAccountTypeAllocationRow[];
  totalValue: number;
};

export type DashboardAssetTypeAllocationData = {
  rows: DashboardAllocationListRow[];
  totalValue: number;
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

const ACCOUNT_TYPE_ALLOCATION_LABELS = {
  bankSavings: 'Épargne bancaire',
  brokerage: 'Bourse',
  crypto: 'Crypto',
  employeeSavings: 'Épargne salariale',
  lifeInsurance: 'Assurance-vie',
  retirement: 'Épargne retraite',
} as const satisfies Record<DashboardAccountTypeAllocationFamily, string>;

const ACCOUNT_TYPE_ALLOCATION_DETAILS = {
  bankSavings: 'Livret A, LDDS, LEP, PEL, CEL, compte à terme, autre',
  brokerage: 'PEA, CTO',
  crypto: 'Comptes crypto',
  employeeSavings: 'PEE, PERCO / PERECO',
  lifeInsurance: "Contrats d'assurance-vie",
  retirement: 'PER individuel',
} as const satisfies Record<DashboardAccountTypeAllocationFamily, string>;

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

const DASHBOARD_ACCOUNT_TYPE_ALLOCATION_COLORS = [
  '#2dd4bf',
  '#f97316',
  '#38bdf8',
  '#a78bfa',
  '#facc15',
  '#fb7185',
  '#84cc16',
  '#f472b6',
] as const;

/**
 * Builds current account allocation rows from the latest wealth point.
 *
 * @param timeline Consolidated wealth timeline sorted newest first.
 * @returns Display-ready account allocation data.
 */
export function createDashboardAccountAllocationData(
  timeline: readonly PortfolioWealthValuationTimelinePoint[],
): DashboardAccountAllocationData {
  const latestPoint = timeline.at(0);

  return {
    hasValuationData: Boolean(latestPoint),
    rows: latestPoint ? getAccountAllocationRows(latestPoint) : [],
    totalValue: Number(latestPoint?.totalValue ?? 0),
  };
}

/**
 * Builds current account-type allocation rows from the latest wealth point.
 *
 * @param timeline Consolidated wealth timeline sorted newest first.
 * @returns Display-ready account-type allocation data.
 */
export function createDashboardAccountTypeAllocationData(
  timeline: readonly PortfolioWealthValuationTimelinePoint[],
): DashboardAccountTypeAllocationData {
  const latestPoint = timeline.at(0);
  const rows = latestPoint ? getAccountTypeAllocationRows(latestPoint) : [];

  return {
    hasValuationData: Boolean(latestPoint),
    rows,
    totalValue: sumAllocationValues(rows),
  };
}

/**
 * Builds asset-family allocation rows from active positions and latest values.
 *
 * @param positions Active dashboard positions.
 * @param valuationSnapshots Latest valuation snapshots for active positions.
 * @returns Display-ready asset allocation data.
 */
export function createDashboardAssetTypeAllocationData(
  positions: readonly PortfolioPositionSummary[],
  valuationSnapshots: readonly PortfolioValuationSnapshotSummary[],
): DashboardAssetTypeAllocationData {
  const rows = getAssetTypeAllocationRows(positions, valuationSnapshots);

  return {
    rows,
    totalValue: sumAllocationValues(rows),
  };
}

/**
 * Builds a chart config for the current account-type allocation rows.
 *
 * @param rows Display-ready account-type allocation rows.
 * @returns Recharts-compatible chart configuration.
 */
export function getAccountTypeAllocationChartConfig(
  rows: readonly DashboardAccountTypeAllocationRow[],
) {
  return Object.fromEntries(
    rows.map((row) => [
      row.family,
      {
        color: row.color,
        label: row.label,
      },
    ]),
  ) satisfies ChartConfig;
}

function getAccountAllocationRows(
  point: PortfolioWealthValuationTimelinePoint,
): DashboardAllocationListRow[] {
  const totalValue = Number(point.totalValue);

  if (totalValue <= 0) {
    return [];
  }

  return point.accounts
    .map((account) => {
      const accountValue = Number(account.totalValue);

      return {
        detail: getAccountAllocationFamilyLabel(account.valuationFamily),
        id: account.accountId,
        label: account.accountName ?? account.accountId,
        percentage: (accountValue / totalValue) * 100,
        totalValue: accountValue,
      };
    })
    .sort(
      (left, right) =>
        right.totalValue - left.totalValue ||
        left.label.localeCompare(right.label) ||
        left.id.localeCompare(right.id),
    );
}

function getAccountTypeAllocationRows(
  point: PortfolioWealthValuationTimelinePoint,
): DashboardAccountTypeAllocationRow[] {
  const totalValue = Number(point.totalValue);

  if (totalValue <= 0) {
    return [];
  }

  const totalsByFamily = new Map<
    DashboardAccountTypeAllocationFamily,
    number
  >();

  for (const account of point.accounts) {
    const accountValue = Number(account.totalValue);

    if (accountValue <= 0) {
      continue;
    }

    const family = getAccountTypeAllocationFamily(account.accountKind);
    totalsByFamily.set(
      family,
      (totalsByFamily.get(family) ?? 0) + accountValue,
    );
  }

  const allocatedTotal = sumMapValues(totalsByFamily);

  return [...totalsByFamily.entries()]
    .map(([family, totalValue]) => ({
      color: '',
      detail: ACCOUNT_TYPE_ALLOCATION_DETAILS[family],
      family,
      label: ACCOUNT_TYPE_ALLOCATION_LABELS[family],
      percentage: (totalValue / allocatedTotal) * 100,
      totalValue,
    }))
    .sort(
      (left, right) =>
        right.totalValue - left.totalValue ||
        left.label.localeCompare(right.label),
    )
    .map((row, index) => ({
      ...row,
      color:
        DASHBOARD_ACCOUNT_TYPE_ALLOCATION_COLORS[
          index % DASHBOARD_ACCOUNT_TYPE_ALLOCATION_COLORS.length
        ]!,
    }));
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

  const allocatedTotal = sumMapValues(totalsByFamily);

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

function getAccountAllocationFamilyLabel(
  valuationFamily: PortfolioAccountValuationFamily,
) {
  if (valuationFamily === 'BALANCE') {
    return 'Solde bancaire';
  }

  if (valuationFamily === 'SUPPORT') {
    return 'Supports valorisés';
  }

  return 'Titres et positions';
}

function getAccountTypeAllocationFamily(
  accountKind: PortfolioAccountKind,
): DashboardAccountTypeAllocationFamily {
  if (
    accountKind === PORTFOLIO_ACCOUNT_KINDS.pea ||
    accountKind === PORTFOLIO_ACCOUNT_KINDS.peaPme ||
    accountKind === PORTFOLIO_ACCOUNT_KINDS.brokerage
  ) {
    return 'brokerage';
  }

  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.lifeInsurance) {
    return 'lifeInsurance';
  }

  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.per) {
    return 'retirement';
  }

  if (
    accountKind === PORTFOLIO_ACCOUNT_KINDS.pee ||
    accountKind === PORTFOLIO_ACCOUNT_KINDS.perco
  ) {
    return 'employeeSavings';
  }

  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.crypto) {
    return 'crypto';
  }

  return 'bankSavings';
}

function getAssetTypeAllocationFamily(
  assetType: PortfolioPositionAssetType,
): AssetTypeAllocationFamily {
  if (assetType === PORTFOLIO_POSITION_ASSET_TYPES.etf) {
    return 'etf';
  }

  if (assetType === PORTFOLIO_POSITION_ASSET_TYPES.stock) {
    return 'stocks';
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

function sumAllocationValues(rows: readonly { totalValue: number }[]) {
  return rows.reduce((total, row) => total + row.totalValue, 0);
}

function sumMapValues(map: ReadonlyMap<unknown, number>) {
  return [...map.values()].reduce((total, value) => total + value, 0);
}
