/**
 * @fileoverview Display-row builders for dashboard allocation cards.
 */

import type { ChartConfig } from '@/components/ui/chart';
import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
import {
  calculatePortfolioAssetAllocation,
  type PortfolioAssetAllocation,
  type PortfolioAssetAllocationCashInput,
  type PortfolioAssetAllocationFamilyRow,
  type PortfolioAssetAllocationSupportRow,
} from '@/lib/portfolio/portfolio-asset-allocation';
import type {
  PortfolioAccountKind,
  PortfolioAccountValuationFamily,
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
  families: PortfolioAssetAllocationFamilyRow[];
  hiddenSupportCount: number;
  supports: PortfolioAssetAllocationSupportRow[];
  totalSupportCount: number;
  totalValue: number;
};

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
 * Builds asset allocation data from active positions, latest values, and cash.
 *
 * @param positions Active dashboard positions.
 * @param valuationSnapshots Latest valuation snapshots for active positions.
 * @param cashBreakdown Account-scoped cash balances included as liquidities.
 * @returns Display-ready asset allocation data.
 */
export function createDashboardAssetTypeAllocationData(
  positions: readonly PortfolioPositionSummary[],
  valuationSnapshots: readonly PortfolioValuationSnapshotSummary[],
  cashBreakdown: readonly PortfolioAssetAllocationCashInput[] = [],
): DashboardAssetTypeAllocationData {
  return createDashboardAssetTypeAllocationDataFromAggregate(
    calculatePortfolioAssetAllocation({
      cashBreakdown,
      positions,
      valuationSnapshots,
    }),
  );
}

/**
 * Converts a materialized asset allocation aggregate into dashboard props.
 *
 * @param allocation Fresh/current aggregate asset allocation payload.
 * @returns Dashboard card data without additional portfolio history reads.
 */
export function createDashboardAssetTypeAllocationDataFromAggregate(
  allocation: PortfolioAssetAllocation,
): DashboardAssetTypeAllocationData {
  return {
    families: allocation.families,
    hiddenSupportCount: allocation.hiddenSupportCount,
    supports: allocation.supports,
    totalSupportCount: allocation.totalSupportCount,
    totalValue: Number(allocation.totalValue),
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

function getAccountAllocationFamilyLabel(
  valuationFamily: PortfolioAccountValuationFamily,
) {
  if (valuationFamily === 'BALANCE') {
    return 'Solde bancaire';
  }

  if (valuationFamily === 'SUPPORT') {
    return 'Supports valorisés';
  }

  return 'Titres et supports';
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

function sumAllocationValues(rows: readonly { totalValue: number }[]) {
  return rows.reduce((total, row) => total + row.totalValue, 0);
}

function sumMapValues(map: ReadonlyMap<unknown, number>) {
  return [...map.values()].reduce((total, value) => total + value, 0);
}
