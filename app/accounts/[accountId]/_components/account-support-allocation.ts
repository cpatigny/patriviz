import { isSingleBalancePortfolioAccountKind } from '@/lib/portfolio/portfolio-account-behavior';
import type {
  PortfolioAccountKind,
  PortfolioAccountValuationTimelinePoint,
} from '@/lib/types/portfolio';

const MAX_ALLOCATION_ROWS = 6;

export type AccountSupportAllocationRow = {
  key: string;
  label: string;
  percentage: number;
  value: number;
};

export type AccountSupportAllocation = {
  hasNegativeCash: boolean;
  rows: AccountSupportAllocationRow[];
  totalValue: number;
};

/** Builds a positive, display-safe allocation for one multi-support account. */
export function createAccountSupportAllocation({
  accountKind,
  cashBalance,
  positions,
}: {
  accountKind: PortfolioAccountKind;
  cashBalance: string;
  positions: PortfolioAccountValuationTimelinePoint['positions'];
}): AccountSupportAllocation | null {
  if (isSingleBalancePortfolioAccountKind(accountKind)) {
    return null;
  }

  const numericCashBalance = Number(cashBalance);
  const supportRows = positions
    .map((position) => ({
      key: position.portfolioPositionId,
      label: position.positionLabel,
      value: Number(position.value),
    }))
    .filter((row) => Number.isFinite(row.value) && row.value > 0)
    .sort((left, right) => right.value - left.value);
  const hasPositiveCash = numericCashBalance > 0;
  const availableSupportRows = MAX_ALLOCATION_ROWS - (hasPositiveCash ? 1 : 0);
  const visibleSupportCount =
    supportRows.length > availableSupportRows
      ? availableSupportRows - 1
      : availableSupportRows;
  const visibleRows = supportRows.slice(0, visibleSupportCount);
  const hiddenValue = supportRows
    .slice(visibleSupportCount)
    .reduce((total, row) => total + row.value, 0);

  if (hiddenValue > 0) {
    visibleRows.push({ key: 'other', label: 'Autres', value: hiddenValue });
  }
  if (hasPositiveCash) {
    visibleRows.push({
      key: 'cash',
      label: 'Liquidités',
      value: numericCashBalance,
    });
  }

  const totalValue = visibleRows.reduce((total, row) => total + row.value, 0);
  if (totalValue <= 0) {
    return null;
  }

  return {
    hasNegativeCash: numericCashBalance < 0,
    rows: visibleRows.map((row) => ({
      ...row,
      percentage: (row.value / totalValue) * 100,
    })),
    totalValue,
  };
}
