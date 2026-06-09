import { describe, expect, it } from '@jest/globals';

import {
  PORTFOLIO_POSITION_ASSET_TYPES,
  PORTFOLIO_VALUATION_SOURCES,
} from '@/lib/constants/portfolio';
import type {
  PortfolioPositionSummary,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';

import {
  PORTFOLIO_ASSET_ALLOCATION_TOP_SUPPORT_LIMIT,
  calculatePortfolioAssetAllocation,
  consolidatePortfolioAssetAllocations,
} from './portfolio-asset-allocation';

describe('portfolio asset allocation', () => {
  it('includes cash and groups valued supports by complete asset families', () => {
    const allocation = calculatePortfolioAssetAllocation({
      cashBreakdown: [createCashBreakdown({ cashBalance: '250.00' })],
      positions: [
        createPosition({
          assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
          id: 'position-etf',
          label: 'ETF Monde',
        }),
        createPosition({
          assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
          id: 'position-stock',
          label: 'Air Liquide',
        }),
      ],
      valuationSnapshots: [
        createSnapshot({
          portfolioPositionId: 'position-etf',
          value: '1000.00',
        }),
        createSnapshot({
          id: 'snapshot-stock',
          portfolioPositionId: 'position-stock',
          value: '750.00',
        }),
      ],
    });

    expect(allocation.totalValue).toBe('2000.00');
    expect(allocation.families).toEqual([
      expect.objectContaining({
        family: 'etf',
        label: 'ETF',
        percentage: 50,
        totalValue: '1000.00',
      }),
      expect.objectContaining({
        family: 'stocks',
        label: 'Actions',
        percentage: 37.5,
        totalValue: '750.00',
      }),
      expect.objectContaining({
        family: 'cash',
        label: 'Liquidités',
        percentage: 12.5,
        totalValue: '250.00',
      }),
    ]);
    expect(allocation.supports).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          detail: 'PEA',
          id: 'cash:account-1',
          label: 'PEA Core',
          totalValue: '250.00',
        }),
      ]),
    );
  });

  it('consolidates supports by ISIN before label and symbol', () => {
    const allocation = calculatePortfolioAssetAllocation({
      cashBreakdown: [],
      positions: [
        createPosition({
          id: 'position-1',
          isin: ' lu1681043599 ',
          label: 'Amundi MSCI World',
          symbol: 'CW8',
        }),
        createPosition({
          id: 'position-2',
          isin: 'LU1681043599',
          label: 'MSCI World ETF',
          symbol: 'CW8X',
        }),
      ],
      valuationSnapshots: [
        createSnapshot({
          portfolioPositionId: 'position-1',
          value: '1000.00',
        }),
        createSnapshot({
          id: 'snapshot-2',
          portfolioPositionId: 'position-2',
          value: '500.00',
        }),
      ],
    });

    expect(allocation.supports).toHaveLength(1);
    expect(allocation.supports[0]).toMatchObject({
      id: 'isin:LU1681043599',
      totalValue: '1500.00',
    });
  });

  it('falls back to asset type, symbol, and normalized label without ISIN', () => {
    const allocation = calculatePortfolioAssetAllocation({
      cashBreakdown: [],
      positions: [
        createPosition({
          id: 'position-1',
          isin: null,
          label: '  Bitcoin ',
          symbol: 'btc',
          assetType: PORTFOLIO_POSITION_ASSET_TYPES.crypto,
        }),
        createPosition({
          id: 'position-2',
          isin: null,
          label: 'BITCOIN',
          symbol: 'BTC',
          assetType: PORTFOLIO_POSITION_ASSET_TYPES.crypto,
        }),
      ],
      valuationSnapshots: [
        createSnapshot({
          portfolioPositionId: 'position-1',
          value: '900.00',
        }),
        createSnapshot({
          id: 'snapshot-2',
          portfolioPositionId: 'position-2',
          value: '100.00',
        }),
      ],
    });

    expect(allocation.supports).toHaveLength(1);
    expect(allocation.supports[0]).toMatchObject({
      id: 'fallback:CRYPTO:BTC:BITCOIN',
      totalValue: '1000.00',
    });
  });

  it('keeps only top supports and groups the rest into Autres supports', () => {
    const positions = Array.from({ length: 55 }, (_, index) =>
      createPosition({
        id: `position-${index}`,
        isin: `FR000000${index.toString().padStart(4, '0')}`,
        label: `Support ${index}`,
        symbol: `S${index}`,
      }),
    );
    const valuationSnapshots = positions.map((position, index) =>
      createSnapshot({
        id: `snapshot-${index}`,
        portfolioPositionId: position.id,
        value: (1000 - index).toFixed(2),
      }),
    );

    const allocation = calculatePortfolioAssetAllocation({
      cashBreakdown: [],
      positions,
      valuationSnapshots,
    });

    expect(allocation.totalSupportCount).toBe(55);
    expect(allocation.hiddenSupportCount).toBe(5);
    expect(allocation.supports).toHaveLength(
      PORTFOLIO_ASSET_ALLOCATION_TOP_SUPPORT_LIMIT + 1,
    );
    expect(allocation.supports.at(-1)).toMatchObject({
      id: 'other-supports',
      label: 'Autres supports',
    });
  });

  it('consolidates account allocations into a bounded profile allocation', () => {
    const firstAllocation = calculatePortfolioAssetAllocation({
      cashBreakdown: [
        createCashBreakdown({
          accountId: 'account-1',
          accountName: 'PEA Core',
          cashBalance: '100.00',
        }),
      ],
      positions: [
        createPosition({
          id: 'position-1',
          isin: 'LU1681043599',
          label: 'ETF Monde',
        }),
      ],
      valuationSnapshots: [
        createSnapshot({
          portfolioPositionId: 'position-1',
          value: '1000.00',
        }),
      ],
    });
    const secondAllocation = calculatePortfolioAssetAllocation({
      cashBreakdown: [
        createCashBreakdown({
          accountId: 'account-2',
          accountName: 'CTO Income',
          cashBalance: '50.00',
        }),
      ],
      positions: [
        createPosition({
          id: 'position-2',
          isin: 'LU1681043599',
          label: 'ETF Monde',
        }),
      ],
      valuationSnapshots: [
        createSnapshot({
          portfolioPositionId: 'position-2',
          value: '500.00',
        }),
      ],
    });

    const allocation = consolidatePortfolioAssetAllocations([
      firstAllocation,
      secondAllocation,
    ]);

    expect(allocation.totalValue).toBe('1650.00');
    expect(allocation.supports).toEqual([
      expect.objectContaining({
        id: 'isin:LU1681043599',
        totalValue: '1500.00',
      }),
      expect.objectContaining({
        id: 'cash:account-1',
        totalValue: '100.00',
      }),
      expect.objectContaining({
        id: 'cash:account-2',
        totalValue: '50.00',
      }),
    ]);
  });

  it('keeps account hidden support value when consolidating profile allocation', () => {
    const positions = Array.from({ length: 55 }, (_, index) =>
      createPosition({
        id: `position-${index}`,
        isin: `FR000000${index.toString().padStart(4, '0')}`,
        label: `Support ${index}`,
        symbol: `S${index}`,
      }),
    );
    const valuationSnapshots = positions.map((position, index) =>
      createSnapshot({
        id: `snapshot-${index}`,
        portfolioPositionId: position.id,
        value: (1000 - index).toFixed(2),
      }),
    );
    const accountAllocation = calculatePortfolioAssetAllocation({
      cashBreakdown: [],
      positions,
      valuationSnapshots,
    });

    const profileAllocation = consolidatePortfolioAssetAllocations([
      accountAllocation,
    ]);

    expect(profileAllocation.totalValue).toBe(accountAllocation.totalValue);
    expect(profileAllocation.hiddenSupportCount).toBe(
      accountAllocation.hiddenSupportCount,
    );
    expect(profileAllocation.supports.at(-1)).toMatchObject({
      id: 'other-supports',
      label: 'Autres supports',
    });
  });
});

function createPosition(
  overrides: Partial<PortfolioPositionSummary> = {},
): PortfolioPositionSummary {
  return {
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    id: 'position-1',
    isin: null,
    isArchived: false,
    label: 'ETF Monde',
    symbol: 'CW8',
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  };
}

function createCashBreakdown(overrides: {
  accountId?: string;
  accountName?: string;
  cashBalance: string;
}) {
  return {
    accountId: overrides.accountId ?? 'account-1',
    accountKind: 'PEA' as const,
    accountName: overrides.accountName ?? 'PEA Core',
    cashBalance: overrides.cashBalance,
  };
}

function createSnapshot(
  overrides: Partial<PortfolioValuationSnapshotSummary> = {},
): PortfolioValuationSnapshotSummary {
  return {
    createdAt: new Date('2026-02-01T00:00:00.000Z'),
    id: 'snapshot-1',
    portfolioPositionId: 'position-1',
    positionAssetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
    positionLabel: 'ETF Monde',
    positionSymbol: 'CW8',
    source: PORTFOLIO_VALUATION_SOURCES.manual,
    updatedAt: new Date('2026-02-01T00:00:00.000Z'),
    valuedAt: new Date('2026-02-01T00:00:00.000Z'),
    value: '100.00',
    ...overrides,
  };
}
