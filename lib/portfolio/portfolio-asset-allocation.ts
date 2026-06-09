/**
 * @fileoverview Bounded portfolio asset allocation summaries persisted in
 * analytics aggregates and rendered by dashboard allocation cards.
 */

import {
  PORTFOLIO_ACCOUNT_KIND_LABELS,
  PORTFOLIO_POSITION_ASSET_TYPES,
} from '@/lib/constants/portfolio';
import type {
  PortfolioAccountKind,
  PortfolioPositionAssetType,
  PortfolioPositionSummary,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';

import { addMoneyAmounts } from './portfolio-ledger';
import { calculateLatestPortfolioPositionValuations } from './portfolio-valuations';

export const PORTFOLIO_ASSET_ALLOCATION_TOP_SUPPORT_LIMIT = 50;

export type PortfolioAssetAllocationFamily =
  | 'bonds'
  | 'cash'
  | 'crypto'
  | 'euroFunds'
  | 'etf'
  | 'funds'
  | 'other'
  | 'realEstate'
  | 'stocks';

export type PortfolioAssetAllocationFamilyRow = {
  detail: string;
  family: PortfolioAssetAllocationFamily;
  label: string;
  percentage: number;
  totalValue: string;
};

export type PortfolioAssetAllocationSupportRow = {
  assetType: PortfolioPositionAssetType | 'CASH';
  detail: string | null;
  family: PortfolioAssetAllocationFamily;
  id: string;
  isin: string | null;
  label: string;
  percentage: number;
  symbol: string | null;
  totalValue: string;
};

export type PortfolioAssetAllocation = {
  families: PortfolioAssetAllocationFamilyRow[];
  hiddenSupportCount: number;
  supports: PortfolioAssetAllocationSupportRow[];
  totalSupportCount: number;
  totalValue: string;
};

export type CalculatePortfolioAssetAllocationInput = {
  cashBreakdown?: readonly PortfolioAssetAllocationCashInput[] | undefined;
  positions: readonly PortfolioPositionSummary[];
  valuationSnapshots: readonly PortfolioValuationSnapshotSummary[];
};

export type PortfolioAssetAllocationCashInput = {
  accountId: string;
  accountKind: PortfolioAccountKind;
  accountName: string;
  cashBalance: string;
};

const CASH_SUPPORT_ID_PREFIX = 'cash';
const OTHER_SUPPORT_ID = 'other-supports';

const ASSET_ALLOCATION_FAMILY_LABELS = {
  bonds: 'Obligations',
  cash: 'Liquidités',
  crypto: 'Crypto',
  euroFunds: 'Fonds euros',
  etf: 'ETF',
  funds: 'Fonds',
  other: 'Autres',
  realEstate: 'Immobilier papier',
  stocks: 'Actions',
} as const satisfies Record<PortfolioAssetAllocationFamily, string>;

const ASSET_ALLOCATION_FAMILY_DETAILS = {
  bonds: 'Titres obligataires',
  cash: 'Solde espèces disponible',
  crypto: 'Actifs numériques',
  euroFunds: 'Supports en euros',
  etf: 'Trackers indiciels',
  funds: 'Fonds, OPCVM, SICAV, FCP',
  other: 'Supports atypiques',
  realEstate: 'SCPI',
  stocks: 'Actions cotées',
} as const satisfies Record<PortfolioAssetAllocationFamily, string>;

/**
 * Calculates a bounded asset allocation for one account from active supports,
 * latest support valuations, and cash balance.
 *
 * @param input Cash, positions, and valuation snapshots scoped to one account.
 * @returns Materialized allocation with complete families and top supports.
 */
export function calculatePortfolioAssetAllocation(
  input: CalculatePortfolioAssetAllocationInput,
): PortfolioAssetAllocation {
  const activePositions = input.positions.filter(
    (position) => !position.isArchived,
  );
  const latestValuations = calculateLatestPortfolioPositionValuations(
    activePositions,
    input.valuationSnapshots,
  );
  const supportsByKey = new Map<string, PortfolioAssetAllocationSupportRow>();

  for (const cashRow of input.cashBreakdown ?? []) {
    const cashValue = normalizeMoney(cashRow.cashBalance);

    if (Number(cashValue) <= 0) {
      continue;
    }

    const cashSupportId = `${CASH_SUPPORT_ID_PREFIX}:${cashRow.accountId}`;

    supportsByKey.set(cashSupportId, {
      assetType: 'CASH',
      detail: PORTFOLIO_ACCOUNT_KIND_LABELS[cashRow.accountKind],
      family: 'cash',
      id: cashSupportId,
      isin: null,
      label: cashRow.accountName,
      percentage: 0,
      symbol: null,
      totalValue: cashValue,
    });
  }

  for (const position of activePositions) {
    if (position.assetType === PORTFOLIO_POSITION_ASSET_TYPES.cash) {
      continue;
    }

    const latestValuation = latestValuations.get(position.id);
    const latestValue = normalizeMoney(latestValuation?.value ?? '0.00');

    if (Number(latestValue) <= 0) {
      continue;
    }

    const family = getPortfolioAssetAllocationFamily(position.assetType);
    const key = getSupportConsolidationKey(position);
    const existingSupport = supportsByKey.get(key);

    if (existingSupport) {
      supportsByKey.set(key, {
        ...existingSupport,
        totalValue: addMoneyAmounts(existingSupport.totalValue, latestValue),
      });
      continue;
    }

    supportsByKey.set(key, {
      assetType: position.assetType,
      detail: null,
      family,
      id: key,
      isin: position.isin,
      label: position.label,
      percentage: 0,
      symbol: position.symbol,
      totalValue: latestValue,
    });
  }

  return createBoundedPortfolioAssetAllocation([...supportsByKey.values()]);
}

/**
 * Consolidates account-level asset allocation summaries into one profile-level
 * allocation without reading raw support histories again.
 *
 * @param accountAllocations Fresh account allocation summaries.
 * @returns Profile allocation with the same top-support bound.
 */
export function consolidatePortfolioAssetAllocations(
  accountAllocations: readonly (PortfolioAssetAllocation | null)[],
): PortfolioAssetAllocation {
  const supportsById = new Map<string, PortfolioAssetAllocationSupportRow>();
  const totalsByFamily = new Map<PortfolioAssetAllocationFamily, string>();
  let accountHiddenSupportCount = 0;

  for (const allocation of accountAllocations) {
    if (!allocation) {
      continue;
    }

    accountHiddenSupportCount += allocation.hiddenSupportCount;

    for (const family of allocation.families) {
      totalsByFamily.set(
        family.family,
        addMoneyAmounts(
          totalsByFamily.get(family.family) ?? '0.00',
          family.totalValue,
        ),
      );
    }

    for (const support of allocation.supports) {
      const existingSupport = supportsById.get(support.id);

      if (existingSupport) {
        supportsById.set(support.id, {
          ...existingSupport,
          totalValue: addMoneyAmounts(
            existingSupport.totalValue,
            support.totalValue,
          ),
        });
        continue;
      }

      supportsById.set(support.id, {
        ...support,
        percentage: 0,
      });
    }
  }

  return createBoundedPortfolioAssetAllocationFromFamilyTotals({
    accountHiddenSupportCount,
    supports: [...supportsById.values()],
    totalsByFamily,
  });
}

function createBoundedPortfolioAssetAllocation(
  rawSupports: readonly PortfolioAssetAllocationSupportRow[],
): PortfolioAssetAllocation {
  const sortedSupports = [...rawSupports]
    .filter((support) => Number(support.totalValue) > 0)
    .sort(compareAssetAllocationSupports);
  const totalValue = sortedSupports.reduce(
    (total, support) => addMoneyAmounts(total, support.totalValue),
    '0.00',
  );
  const totalValueNumber = Number(totalValue);
  const totalSupportCount = sortedSupports.length;

  if (totalValueNumber <= 0) {
    return {
      families: [],
      hiddenSupportCount: 0,
      supports: [],
      totalSupportCount: 0,
      totalValue: '0.00',
    };
  }

  const topSupports = sortedSupports.slice(
    0,
    PORTFOLIO_ASSET_ALLOCATION_TOP_SUPPORT_LIMIT,
  );
  const hiddenSupports = sortedSupports.slice(
    PORTFOLIO_ASSET_ALLOCATION_TOP_SUPPORT_LIMIT,
  );
  const hiddenTotalValue = hiddenSupports.reduce(
    (total, support) => addMoneyAmounts(total, support.totalValue),
    '0.00',
  );
  const visibleSupports = topSupports.map((support) => ({
    ...support,
    percentage: calculateAllocationPercentage(support.totalValue, totalValue),
  }));

  if (hiddenSupports.length > 0 && Number(hiddenTotalValue) > 0) {
    visibleSupports.push({
      assetType: 'CASH',
      detail: null,
      family: 'other',
      id: OTHER_SUPPORT_ID,
      isin: null,
      label: 'Autres supports',
      percentage: calculateAllocationPercentage(hiddenTotalValue, totalValue),
      symbol: null,
      totalValue: hiddenTotalValue,
    });
  }

  return {
    families: createAssetAllocationFamilies(sortedSupports, totalValue),
    hiddenSupportCount: hiddenSupports.length,
    supports: visibleSupports,
    totalSupportCount,
    totalValue,
  };
}

function createAssetAllocationFamilies(
  supports: readonly PortfolioAssetAllocationSupportRow[],
  totalValue: string,
): PortfolioAssetAllocationFamilyRow[] {
  const totalsByFamily = new Map<PortfolioAssetAllocationFamily, string>();

  for (const support of supports) {
    totalsByFamily.set(
      support.family,
      addMoneyAmounts(
        totalsByFamily.get(support.family) ?? '0.00',
        support.totalValue,
      ),
    );
  }

  return createAssetAllocationFamiliesFromTotals(totalsByFamily, totalValue);
}

function createBoundedPortfolioAssetAllocationFromFamilyTotals(input: {
  accountHiddenSupportCount: number;
  supports: readonly PortfolioAssetAllocationSupportRow[];
  totalsByFamily: ReadonlyMap<PortfolioAssetAllocationFamily, string>;
}): PortfolioAssetAllocation {
  const totalValue = [...input.totalsByFamily.values()].reduce(
    (total, value) => addMoneyAmounts(total, value),
    '0.00',
  );
  const totalValueNumber = Number(totalValue);

  if (totalValueNumber <= 0) {
    return {
      families: [],
      hiddenSupportCount: 0,
      supports: [],
      totalSupportCount: 0,
      totalValue: '0.00',
    };
  }

  const otherSupport = input.supports.find(
    (support) => support.id === OTHER_SUPPORT_ID,
  );
  const sortedSupports = input.supports
    .filter((support) => support.id !== OTHER_SUPPORT_ID)
    .filter((support) => Number(support.totalValue) > 0)
    .sort(compareAssetAllocationSupports);
  const topSupports = sortedSupports.slice(
    0,
    PORTFOLIO_ASSET_ALLOCATION_TOP_SUPPORT_LIMIT,
  );
  const profileHiddenSupports = sortedSupports.slice(
    PORTFOLIO_ASSET_ALLOCATION_TOP_SUPPORT_LIMIT,
  );
  const hiddenTotalValue = profileHiddenSupports.reduce(
    (total, support) => addMoneyAmounts(total, support.totalValue),
    otherSupport?.totalValue ?? '0.00',
  );
  const visibleSupports = topSupports.map((support) => ({
    ...support,
    percentage: calculateAllocationPercentage(support.totalValue, totalValue),
  }));

  if (
    (profileHiddenSupports.length > 0 || otherSupport) &&
    Number(hiddenTotalValue) > 0
  ) {
    visibleSupports.push({
      assetType: 'CASH',
      detail: null,
      family: 'other',
      id: OTHER_SUPPORT_ID,
      isin: null,
      label: 'Autres supports',
      percentage: calculateAllocationPercentage(hiddenTotalValue, totalValue),
      symbol: null,
      totalValue: hiddenTotalValue,
    });
  }

  return {
    families: createAssetAllocationFamiliesFromTotals(
      input.totalsByFamily,
      totalValue,
    ),
    hiddenSupportCount:
      input.accountHiddenSupportCount + profileHiddenSupports.length,
    supports: visibleSupports,
    totalSupportCount: sortedSupports.length + input.accountHiddenSupportCount,
    totalValue,
  };
}

function createAssetAllocationFamiliesFromTotals(
  totalsByFamily: ReadonlyMap<PortfolioAssetAllocationFamily, string>,
  totalValue: string,
) {
  return [...totalsByFamily.entries()]
    .map(([family, familyTotalValue]) => ({
      detail: ASSET_ALLOCATION_FAMILY_DETAILS[family],
      family,
      label: ASSET_ALLOCATION_FAMILY_LABELS[family],
      percentage: calculateAllocationPercentage(familyTotalValue, totalValue),
      totalValue: familyTotalValue,
    }))
    .sort(
      (left, right) =>
        Number(right.totalValue) - Number(left.totalValue) ||
        left.label.localeCompare(right.label),
    );
}

function getPortfolioAssetAllocationFamily(
  assetType: PortfolioPositionAssetType,
): PortfolioAssetAllocationFamily {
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

  if (assetType === PORTFOLIO_POSITION_ASSET_TYPES.cash) {
    return 'cash';
  }

  return 'other';
}

function getSupportConsolidationKey(position: PortfolioPositionSummary) {
  const normalizedIsin = normalizeKeyPart(position.isin);

  if (normalizedIsin) {
    return `isin:${normalizedIsin}`;
  }

  return [
    'fallback',
    position.assetType,
    normalizeKeyPart(position.symbol) ?? '',
    normalizeKeyPart(position.label) ?? '',
  ].join(':');
}

function compareAssetAllocationSupports(
  left: PortfolioAssetAllocationSupportRow,
  right: PortfolioAssetAllocationSupportRow,
) {
  return (
    Number(right.totalValue) - Number(left.totalValue) ||
    left.label.localeCompare(right.label) ||
    left.id.localeCompare(right.id)
  );
}

function calculateAllocationPercentage(value: string, totalValue: string) {
  const total = Number(totalValue);

  return total > 0 ? (Number(value) / total) * 100 : 0;
}

function normalizeMoney(value: string) {
  return Number(value).toFixed(2);
}

function normalizeKeyPart(value: string | null) {
  const normalized = value?.trim().toLocaleUpperCase('fr-FR') ?? '';

  return normalized.length > 0 ? normalized : null;
}

export {
  ASSET_ALLOCATION_FAMILY_DETAILS,
  ASSET_ALLOCATION_FAMILY_LABELS,
  OTHER_SUPPORT_ID as PORTFOLIO_ASSET_ALLOCATION_OTHER_SUPPORT_ID,
};
