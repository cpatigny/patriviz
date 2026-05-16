import { describe, expect, it } from '@jest/globals';

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_POSITION_ASSET_TYPES,
  PORTFOLIO_TRANSACTION_KINDS,
} from '@/lib/constants/portfolio';
import type {
  PortfolioPositionSummary,
  PortfolioTransactionSummary,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';

import { calculatePortfolioPositionMetrics } from './portfolio-position-metrics';

describe('portfolio position metrics', () => {
  it('calculates position weight from active position valuations only', () => {
    const metrics = calculatePortfolioPositionMetrics({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.pea,
      positions: [
        createPosition({ id: 'position-1' }),
        createPosition({ id: 'position-2' }),
        createPosition({ id: 'position-3' }),
      ],
      transactions: [],
      valuationSnapshots: [
        createValuation({
          id: 'old',
          portfolioPositionId: 'position-1',
          value: '2000.00',
          valuedAt: new Date('2026-01-01T00:00:00.000Z'),
        }),
        createValuation({
          id: 'latest',
          portfolioPositionId: 'position-1',
          value: '2500.00',
          valuedAt: new Date('2026-02-01T00:00:00.000Z'),
        }),
        createValuation({
          id: 'position-2-latest',
          portfolioPositionId: 'position-2',
          value: '2500.00',
          valuedAt: new Date('2026-02-01T00:00:00.000Z'),
        }),
      ],
    });

    expect(metrics.get('position-1')?.weight).toBe(0.5);
    expect(metrics.get('position-2')?.weight).toBe(0.5);
    expect(metrics.get('position-3')?.weight).toBeNull();
  });

  it('does not calculate position weight for single-balance or archived positions', () => {
    const position = createPosition({ id: 'position-1' });
    const archivedPosition = createPosition({
      id: 'position-archived',
      isArchived: true,
    });
    const valuation = createValuation({
      portfolioPositionId: position.id,
      value: '2500.00',
    });
    const archivedValuation = createValuation({
      id: 'archived-valuation',
      portfolioPositionId: archivedPosition.id,
      value: '2500.00',
    });

    expect(
      calculatePortfolioPositionMetrics({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.livretA,
        positions: [position],
        transactions: [],
        valuationSnapshots: [valuation],
      }).get(position.id)?.weight,
    ).toBeNull();

    const archivedMetrics = calculatePortfolioPositionMetrics({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.pea,
      positions: [position, archivedPosition],
      transactions: [],
      valuationSnapshots: [valuation, archivedValuation],
    });

    expect(archivedMetrics.get(position.id)?.weight).toBe(1);
    expect(archivedMetrics.get(archivedPosition.id)?.weight).toBeNull();
  });

  it('calculates PRU for quantity-tracked holdings after buys and partial sells', () => {
    const position = createPosition({ id: 'position-1' });
    const metrics = calculatePortfolioPositionMetrics({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.pea,
      positions: [position],
      transactions: [
        createTransaction({
          amount: '1000.00',
          executedAt: new Date('2026-01-01T00:00:00.000Z'),
          id: 'buy-1',
          portfolioPositionId: position.id,
          quantity: '10.00000000',
        }),
        createTransaction({
          amount: '2000.00',
          executedAt: new Date('2026-02-01T00:00:00.000Z'),
          id: 'buy-2',
          portfolioPositionId: position.id,
          quantity: '10.00000000',
        }),
        createTransaction({
          amount: '900.00',
          executedAt: new Date('2026-03-01T00:00:00.000Z'),
          id: 'sell-1',
          kind: PORTFOLIO_TRANSACTION_KINDS.sell,
          portfolioPositionId: position.id,
          quantity: '5.00000000',
        }),
      ],
      valuationSnapshots: [],
    });

    expect(metrics.get(position.id)?.averageCost).toBe(150);
  });

  it('calculates gross and estimated net latent gain per position', () => {
    const position = createPosition({ id: 'position-1' });
    const metrics = calculatePortfolioPositionMetrics({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
      estimatedAt: new Date('2026-05-01T00:00:00.000Z'),
      openedAt: new Date('2021-01-01T00:00:00.000Z'),
      positions: [position],
      transactions: [
        createTransaction({
          amount: '1000.00',
          portfolioPositionId: position.id,
          quantity: '10.00000000',
        }),
      ],
      valuationSnapshots: [
        createValuation({
          portfolioPositionId: position.id,
          value: '1500.00',
        }),
      ],
    });
    const positionMetrics = metrics.get(position.id);

    expect(positionMetrics?.unrealizedGainLossAmount).toBe(500);
    expect(positionMetrics?.unrealizedGainLossRate).toBe(0.5);
    expect(positionMetrics?.estimatedNetUnrealizedGainLossAmount).toBe(343);
  });

  it('does not calculate PRU for amount-only supports or unmeasurable opening quantities', () => {
    const support = createPosition({
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.euroFund,
      id: 'support-1',
    });
    const seededPosition = createPosition({ id: 'seeded-position' });
    const metrics = calculatePortfolioPositionMetrics({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
      positions: [support, seededPosition],
      transactions: [
        createTransaction({
          amount: '1000.00',
          portfolioPositionId: support.id,
          quantity: null,
        }),
        createTransaction({
          amount: '0.00',
          kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
          portfolioPositionId: seededPosition.id,
          quantity: '12.00000000',
        }),
      ],
      valuationSnapshots: [],
    });

    expect(metrics.get(support.id)?.averageCost).toBeNull();
    expect(metrics.get(seededPosition.id)?.averageCost).toBeNull();
  });

  it('calculates TWR across valuation periods adjusted for buys and dividends', () => {
    const position = createPosition({ id: 'position-1' });
    const metrics = calculatePortfolioPositionMetrics({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.pea,
      positions: [position],
      transactions: [
        createTransaction({
          amount: '500.00',
          executedAt: new Date('2026-06-01T00:00:00.000Z'),
          portfolioPositionId: position.id,
        }),
        createTransaction({
          amount: '100.00',
          executedAt: new Date('2026-09-01T00:00:00.000Z'),
          kind: PORTFOLIO_TRANSACTION_KINDS.dividend,
          portfolioPositionId: position.id,
          quantity: null,
        }),
      ],
      valuationSnapshots: [
        createValuation({
          portfolioPositionId: position.id,
          value: '1000.00',
          valuedAt: new Date('2026-01-01T00:00:00.000Z'),
        }),
        createValuation({
          id: 'valuation-2',
          portfolioPositionId: position.id,
          value: '1800.00',
          valuedAt: new Date('2026-12-31T00:00:00.000Z'),
        }),
      ],
    });

    expect(metrics.get(position.id)?.timeWeightedReturn).toBeCloseTo(0.4, 8);
  });

  it('chains TWR over multiple subperiods', () => {
    const position = createPosition({ id: 'position-1' });
    const metrics = calculatePortfolioPositionMetrics({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.pea,
      positions: [position],
      transactions: [],
      valuationSnapshots: [
        createValuation({
          portfolioPositionId: position.id,
          value: '1000.00',
          valuedAt: new Date('2026-01-01T00:00:00.000Z'),
        }),
        createValuation({
          id: 'valuation-2',
          portfolioPositionId: position.id,
          value: '1100.00',
          valuedAt: new Date('2026-06-01T00:00:00.000Z'),
        }),
        createValuation({
          id: 'valuation-3',
          portfolioPositionId: position.id,
          value: '1210.00',
          valuedAt: new Date('2026-12-31T00:00:00.000Z'),
        }),
      ],
    });

    expect(metrics.get(position.id)?.timeWeightedReturn).toBeCloseTo(0.21, 8);
  });

  it('does not calculate TWR without two positive valuation anchors', () => {
    const position = createPosition({ id: 'position-1' });

    expect(
      calculatePortfolioPositionMetrics({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.pea,
        positions: [position],
        transactions: [],
        valuationSnapshots: [
          createValuation({
            portfolioPositionId: position.id,
            value: '1000.00',
          }),
        ],
      }).get(position.id)?.timeWeightedReturn,
    ).toBeNull();
    expect(
      calculatePortfolioPositionMetrics({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.pea,
        positions: [position],
        transactions: [],
        valuationSnapshots: [
          createValuation({
            portfolioPositionId: position.id,
            value: '0.00',
            valuedAt: new Date('2026-01-01T00:00:00.000Z'),
          }),
          createValuation({
            id: 'valuation-2',
            portfolioPositionId: position.id,
            value: '1000.00',
            valuedAt: new Date('2026-02-01T00:00:00.000Z'),
          }),
        ],
      }).get(position.id)?.timeWeightedReturn,
    ).toBeNull();
  });

  it('does not calculate TWR when flows make a subperiod return incoherent', () => {
    const position = createPosition({ id: 'position-1' });
    const metrics = calculatePortfolioPositionMetrics({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.pea,
      positions: [position],
      transactions: [
        createTransaction({
          amount: '2000.00',
          executedAt: new Date('2026-06-01T00:00:00.000Z'),
          portfolioPositionId: position.id,
        }),
      ],
      valuationSnapshots: [
        createValuation({
          portfolioPositionId: position.id,
          value: '1000.00',
          valuedAt: new Date('2026-01-01T00:00:00.000Z'),
        }),
        createValuation({
          id: 'valuation-2',
          portfolioPositionId: position.id,
          value: '500.00',
          valuedAt: new Date('2026-12-31T00:00:00.000Z'),
        }),
      ],
    });

    expect(metrics.get(position.id)?.timeWeightedReturn).toBeNull();
  });

  it('calculates annualized TRI from dated cash flows and terminal value', () => {
    const position = createPosition({ id: 'position-1' });
    const metrics = calculatePortfolioPositionMetrics({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.pea,
      positions: [position],
      transactions: [
        createTransaction({
          amount: '1000.00',
          executedAt: new Date('2025-01-01T00:00:00.000Z'),
          portfolioPositionId: position.id,
        }),
      ],
      valuationSnapshots: [
        createValuation({
          portfolioPositionId: position.id,
          value: '1100.00',
          valuedAt: new Date('2026-01-01T00:00:00.000Z'),
        }),
      ],
    });

    expect(metrics.get(position.id)?.internalRateOfReturn).toBeCloseTo(0.1, 6);
    expect(metrics.get(position.id)?.internalRateOfReturnStatus).toBe(
      'available',
    );
  });

  it('does not expose annualized TRI when history is shorter than one year', () => {
    const position = createPosition({ id: 'position-1' });
    const metrics = calculatePortfolioPositionMetrics({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.pea,
      positions: [position],
      transactions: [
        createTransaction({
          amount: '1000.00',
          executedAt: new Date('2026-01-01T00:00:00.000Z'),
          portfolioPositionId: position.id,
        }),
      ],
      valuationSnapshots: [
        createValuation({
          portfolioPositionId: position.id,
          value: '1100.00',
          valuedAt: new Date('2026-02-01T00:00:00.000Z'),
        }),
      ],
    });

    expect(metrics.get(position.id)?.internalRateOfReturn).toBeNull();
    expect(metrics.get(position.id)?.internalRateOfReturnStatus).toBe(
      'short_history',
    );
  });

  it('keeps high annualized TRI available after one year of history', () => {
    const highReturnPosition = createPosition({ id: 'position-high' });
    const metrics = calculatePortfolioPositionMetrics({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.pea,
      positions: [highReturnPosition],
      transactions: [
        createTransaction({
          amount: '1000.00',
          executedAt: new Date('2025-01-01T00:00:00.000Z'),
          id: 'high-buy',
          portfolioPositionId: highReturnPosition.id,
        }),
      ],
      valuationSnapshots: [
        createValuation({
          id: 'high-valuation',
          portfolioPositionId: highReturnPosition.id,
          value: '4000.00',
          valuedAt: new Date('2026-01-01T00:00:00.000Z'),
        }),
      ],
    });

    expect(
      metrics.get(highReturnPosition.id)?.internalRateOfReturn,
    ).toBeCloseTo(3, 6);
    expect(metrics.get(highReturnPosition.id)?.internalRateOfReturnStatus).toBe(
      'available',
    );
  });

  it('calculates annualized TRI over the last 12 months from a starting valuation anchor', () => {
    const position = createPosition({ id: 'position-1' });
    const metrics = calculatePortfolioPositionMetrics({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.pea,
      positions: [position],
      transactions: [
        createTransaction({
          amount: '900.00',
          executedAt: new Date('2024-01-01T00:00:00.000Z'),
          portfolioPositionId: position.id,
        }),
      ],
      valuationSnapshots: [
        createValuation({
          id: 'one-year-start',
          portfolioPositionId: position.id,
          value: '1000.00',
          valuedAt: new Date('2025-01-01T00:00:00.000Z'),
        }),
        createValuation({
          id: 'latest',
          portfolioPositionId: position.id,
          value: '1100.00',
          valuedAt: new Date('2026-01-01T00:00:00.000Z'),
        }),
      ],
    });

    expect(metrics.get(position.id)?.internalRateOfReturnOneYear).toBeCloseTo(
      0.1,
      6,
    );
    expect(metrics.get(position.id)?.internalRateOfReturnOneYearStatus).toBe(
      'available',
    );
  });

  it('does not calculate 12-month TRI without a valuation near one year before the latest valuation', () => {
    const position = createPosition({ id: 'position-1' });
    const metrics = calculatePortfolioPositionMetrics({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.pea,
      positions: [position],
      transactions: [
        createTransaction({
          amount: '1000.00',
          executedAt: new Date('2024-01-01T00:00:00.000Z'),
          portfolioPositionId: position.id,
        }),
      ],
      valuationSnapshots: [
        createValuation({
          id: 'too-recent',
          portfolioPositionId: position.id,
          value: '1000.00',
          valuedAt: new Date('2025-05-01T00:00:00.000Z'),
        }),
        createValuation({
          id: 'latest',
          portfolioPositionId: position.id,
          value: '1100.00',
          valuedAt: new Date('2026-01-01T00:00:00.000Z'),
        }),
      ],
    });

    expect(metrics.get(position.id)?.internalRateOfReturnOneYear).toBeNull();
    expect(metrics.get(position.id)?.internalRateOfReturnOneYearStatus).toBe(
      'not_calculable',
    );
  });

  it('includes sells and dividends as positive TRI cash flows', () => {
    const position = createPosition({ id: 'position-1' });
    const metrics = calculatePortfolioPositionMetrics({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.pea,
      positions: [position],
      transactions: [
        createTransaction({
          amount: '1000.00',
          executedAt: new Date('2025-01-01T00:00:00.000Z'),
          portfolioPositionId: position.id,
        }),
        createTransaction({
          amount: '100.00',
          executedAt: new Date('2025-07-01T00:00:00.000Z'),
          kind: PORTFOLIO_TRANSACTION_KINDS.dividend,
          portfolioPositionId: position.id,
          quantity: null,
        }),
      ],
      valuationSnapshots: [
        createValuation({
          portfolioPositionId: position.id,
          value: '1000.00',
          valuedAt: new Date('2026-01-01T00:00:00.000Z'),
        }),
      ],
    });

    expect(metrics.get(position.id)?.internalRateOfReturn).toBeGreaterThan(0.1);
  });

  it('includes position-linked fees as negative TRI cash flows', () => {
    const position = createPosition({ id: 'position-1' });
    const metrics = calculatePortfolioPositionMetrics({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.pea,
      positions: [position],
      transactions: [
        createTransaction({
          amount: '1000.00',
          executedAt: new Date('2025-01-01T00:00:00.000Z'),
          portfolioPositionId: position.id,
        }),
        createTransaction({
          amount: '100.00',
          executedAt: new Date('2025-01-01T00:00:00.000Z'),
          kind: PORTFOLIO_TRANSACTION_KINDS.fee,
          portfolioPositionId: position.id,
          quantity: null,
        }),
      ],
      valuationSnapshots: [
        createValuation({
          portfolioPositionId: position.id,
          value: '1100.00',
          valuedAt: new Date('2026-01-01T00:00:00.000Z'),
        }),
      ],
    });

    expect(metrics.get(position.id)?.internalRateOfReturn).toBeCloseTo(0, 6);
  });

  it('keeps each position metrics isolated from unrelated position flows', () => {
    const firstPosition = createPosition({ id: 'position-1' });
    const secondPosition = createPosition({ id: 'position-2' });
    const metrics = calculatePortfolioPositionMetrics({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.pea,
      positions: [firstPosition, secondPosition],
      transactions: [
        createTransaction({
          amount: '1000.00',
          executedAt: new Date('2025-01-01T00:00:00.000Z'),
          portfolioPositionId: firstPosition.id,
        }),
        createTransaction({
          amount: '2000.00',
          executedAt: new Date('2025-01-01T00:00:00.000Z'),
          portfolioPositionId: secondPosition.id,
          quantity: '20.00000000',
        }),
      ],
      valuationSnapshots: [
        createValuation({
          portfolioPositionId: firstPosition.id,
          value: '1000.00',
          valuedAt: new Date('2026-01-01T00:00:00.000Z'),
        }),
        createValuation({
          id: 'valuation-2',
          portfolioPositionId: secondPosition.id,
          value: '2000.00',
          valuedAt: new Date('2026-01-01T00:00:00.000Z'),
        }),
      ],
    });

    expect(metrics.get(firstPosition.id)?.weight).toBeCloseTo(1 / 3, 8);
    expect(metrics.get(firstPosition.id)?.averageCost).toBe(100);
    expect(metrics.get(secondPosition.id)?.weight).toBeCloseTo(2 / 3, 8);
    expect(metrics.get(secondPosition.id)?.averageCost).toBe(100);
  });

  it('does not calculate TRI without both invested cash flow and terminal value', () => {
    const position = createPosition({ id: 'position-1' });

    expect(
      calculatePortfolioPositionMetrics({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.pea,
        positions: [position],
        transactions: [],
        valuationSnapshots: [
          createValuation({
            portfolioPositionId: position.id,
            value: '1000.00',
          }),
        ],
      }).get(position.id)?.internalRateOfReturn,
    ).toBeNull();
    expect(
      calculatePortfolioPositionMetrics({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.pea,
        positions: [position],
        transactions: [
          createTransaction({
            amount: '1000.00',
            portfolioPositionId: position.id,
          }),
        ],
        valuationSnapshots: [],
      }).get(position.id)?.internalRateOfReturn,
    ).toBeNull();
  });
});

function createPosition(
  overrides: Partial<PortfolioPositionSummary> &
    Pick<PortfolioPositionSummary, 'id'>,
): PortfolioPositionSummary {
  return {
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    isin: null,
    label: overrides.id,
    symbol: null,
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
    id: overrides.id,
  };
}

function createTransaction(
  overrides: Partial<PortfolioTransactionSummary> &
    Pick<PortfolioTransactionSummary, 'portfolioPositionId'>,
): PortfolioTransactionSummary {
  return {
    amount: '1000.00',
    assetIsin: null,
    assetLabel: null,
    assetSymbol: null,
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
    createdAt: overrides.executedAt ?? new Date('2026-01-01T00:00:00.000Z'),
    currency: 'EUR',
    description: null,
    executedAt: new Date('2026-01-01T00:00:00.000Z'),
    feeAmount: null,
    id: 'transaction-1',
    kind: PORTFOLIO_TRANSACTION_KINDS.buy,
    quantity: '10.00000000',
    transactionGroupId: null,
    unitPrice: '100.00000000',
    updatedAt: overrides.executedAt ?? new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  };
}

function createValuation(
  overrides: Partial<PortfolioValuationSnapshotSummary> &
    Pick<PortfolioValuationSnapshotSummary, 'portfolioPositionId'>,
): PortfolioValuationSnapshotSummary {
  return {
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    id: 'valuation-1',
    positionAssetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
    positionLabel: overrides.portfolioPositionId,
    positionSymbol: null,
    source: 'MANUAL',
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    value: '1000.00',
    valuedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  };
}
