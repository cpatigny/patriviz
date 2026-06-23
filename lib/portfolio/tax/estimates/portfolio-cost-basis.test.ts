import { describe, expect, it } from '@jest/globals';

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_POSITION_ASSET_TYPES,
  PORTFOLIO_TRANSACTION_KINDS,
} from '@/lib/constants/portfolio';
import {
  createPortfolioPositionSummary as createPosition,
  createPortfolioTransactionSummary as createTransaction,
} from '@/tests/support/portfolio-builders';

import {
  calculatePortfolioAccountPositionCostBasis,
  calculatePortfolioAccountPositionCostBasisByDay,
  isCoherentValuedCostBasis,
  isHeldCostBasis,
} from './portfolio-cost-basis';

describe('portfolio cost basis', () => {
  it('keeps a weighted-average remaining cost basis after a partial quantity sell', () => {
    const costBasis = calculatePortfolioAccountPositionCostBasis(
      PORTFOLIO_ACCOUNT_KINDS.brokerage,
      [createPosition({ id: 'position-1' })],
      [
        createTransaction({
          amount: '1000.00',
          createdAt: new Date('2026-01-01T00:00:00.000Z'),
          executedAt: new Date('2026-01-01T00:00:00.000Z'),
          id: 'buy-1',
          kind: PORTFOLIO_TRANSACTION_KINDS.buy,
          portfolioPositionId: 'position-1',
          quantity: '10.00000000',
        }),
        createTransaction({
          amount: '700.00',
          createdAt: new Date('2026-02-01T00:00:00.000Z'),
          executedAt: new Date('2026-02-01T00:00:00.000Z'),
          id: 'sell-1',
          kind: PORTFOLIO_TRANSACTION_KINDS.sell,
          portfolioPositionId: 'position-1',
          quantity: '4.00000000',
        }),
      ],
    ).get('position-1');

    expect(costBasis).toMatchObject({
      costBasisCents: 60000,
      isMeasurable: true,
      quantity: BigInt(600000000),
    });
    expect(costBasis ? isHeldCostBasis(costBasis) : false).toBe(true);
  });

  it('keeps acquisition fees in the remaining cost basis after a partial quantity sell', () => {
    const costBasis = calculatePortfolioAccountPositionCostBasis(
      PORTFOLIO_ACCOUNT_KINDS.brokerage,
      [createPosition({ id: 'position-1' })],
      [
        createTransaction({
          amount: '1010.00',
          createdAt: new Date('2026-01-01T00:00:00.000Z'),
          executedAt: new Date('2026-01-01T00:00:00.000Z'),
          feeAmount: '10.00',
          id: 'buy-1',
          kind: PORTFOLIO_TRANSACTION_KINDS.buy,
          portfolioPositionId: 'position-1',
          quantity: '10.00000000',
        }),
        createTransaction({
          amount: '480.00',
          createdAt: new Date('2026-02-01T00:00:00.000Z'),
          executedAt: new Date('2026-02-01T00:00:00.000Z'),
          feeAmount: '20.00',
          id: 'sell-1',
          kind: PORTFOLIO_TRANSACTION_KINDS.sell,
          portfolioPositionId: 'position-1',
          quantity: '4.00000000',
        }),
      ],
    ).get('position-1');

    expect(costBasis).toMatchObject({
      costBasisCents: 60600,
      isMeasurable: true,
      quantity: BigInt(600000000),
    });
  });

  it('clears cost basis after a full quantity sell', () => {
    const costBasis = calculatePortfolioAccountPositionCostBasis(
      PORTFOLIO_ACCOUNT_KINDS.brokerage,
      [createPosition({ id: 'position-1' })],
      [
        createTransaction({
          amount: '1000.00',
          id: 'buy-1',
          kind: PORTFOLIO_TRANSACTION_KINDS.buy,
          portfolioPositionId: 'position-1',
          quantity: '10.00000000',
        }),
        createTransaction({
          amount: '1200.00',
          id: 'sell-1',
          kind: PORTFOLIO_TRANSACTION_KINDS.sell,
          portfolioPositionId: 'position-1',
          quantity: '10.00000000',
        }),
      ],
    ).get('position-1');

    expect(costBasis).toMatchObject({
      costBasisCents: 0,
      isMeasurable: true,
      quantity: BigInt(0),
    });
    expect(costBasis ? isHeldCostBasis(costBasis) : true).toBe(false);
  });

  it('marks quantity-tracked positions unmeasurable when cost-basis transactions miss quantity', () => {
    const costBasis = calculatePortfolioAccountPositionCostBasis(
      PORTFOLIO_ACCOUNT_KINDS.brokerage,
      [createPosition({ id: 'position-1' })],
      [
        createTransaction({
          amount: '1000.00',
          id: 'buy-1',
          kind: PORTFOLIO_TRANSACTION_KINDS.buy,
          portfolioPositionId: 'position-1',
          quantity: null,
        }),
      ],
    ).get('position-1');

    expect(costBasis).toMatchObject({
      isMeasurable: false,
    });
    expect(costBasis ? isHeldCostBasis(costBasis) : true).toBe(false);
  });

  it('tracks amount-only support cost basis by amount', () => {
    const costBasis = calculatePortfolioAccountPositionCostBasis(
      PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
      [
        createPosition({
          assetType: PORTFOLIO_POSITION_ASSET_TYPES.euroFund,
          id: 'support-1',
        }),
      ],
      [
        createTransaction({
          amount: '1000.00',
          id: 'buy-1',
          kind: PORTFOLIO_TRANSACTION_KINDS.buy,
          portfolioPositionId: 'support-1',
          quantity: null,
        }),
        createTransaction({
          amount: '250.00',
          id: 'sell-1',
          kind: PORTFOLIO_TRANSACTION_KINDS.sell,
          portfolioPositionId: 'support-1',
          quantity: null,
        }),
      ],
    ).get('support-1');

    expect(costBasis).toMatchObject({
      costBasisCents: 75000,
      isMeasurable: true,
      quantity: null,
    });
    expect(costBasis ? isHeldCostBasis(costBasis) : false).toBe(true);
  });

  it('matches point-in-time cost basis snapshots from repeated full calculations', () => {
    const positions = [
      createPosition({ id: 'position-1' }),
      createPosition({ id: 'position-2' }),
    ];
    const transactions = [
      createTransaction({
        amount: '1000.00',
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        executedAt: new Date('2026-01-01T00:00:00.000Z'),
        id: 'buy-1',
        kind: PORTFOLIO_TRANSACTION_KINDS.buy,
        portfolioPositionId: 'position-1',
        quantity: '10.00000000',
      }),
      createTransaction({
        amount: '500.00',
        createdAt: new Date('2026-01-03T00:00:00.000Z'),
        executedAt: new Date('2026-01-03T00:00:00.000Z'),
        id: 'buy-2',
        kind: PORTFOLIO_TRANSACTION_KINDS.buy,
        portfolioPositionId: 'position-2',
        quantity: '5.00000000',
      }),
      createTransaction({
        amount: '250.00',
        createdAt: new Date('2026-01-05T00:00:00.000Z'),
        executedAt: new Date('2026-01-05T00:00:00.000Z'),
        id: 'sell-1',
        kind: PORTFOLIO_TRANSACTION_KINDS.sell,
        portfolioPositionId: 'position-1',
        quantity: '2.50000000',
      }),
    ];
    const dayKeys = ['2026-01-06', '2026-01-02', '2026-01-04'];
    const costBasisByDay = calculatePortfolioAccountPositionCostBasisByDay(
      PORTFOLIO_ACCOUNT_KINDS.brokerage,
      positions,
      transactions,
      dayKeys,
    );

    for (const dayKey of dayKeys) {
      const expected = calculatePortfolioAccountPositionCostBasis(
        PORTFOLIO_ACCOUNT_KINDS.brokerage,
        positions,
        transactions.filter(
          (transaction) =>
            transaction.executedAt.toISOString().slice(0, 10) <= dayKey,
        ),
      );

      expect(costBasisByDay.get(dayKey)).toEqual(expected);
    }
  });

  it('clamps amount-only cost basis at zero after an oversized withdrawal', () => {
    const costBasis = calculatePortfolioAccountPositionCostBasis(
      PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
      [
        createPosition({
          assetType: PORTFOLIO_POSITION_ASSET_TYPES.euroFund,
          id: 'support-1',
        }),
      ],
      [
        createTransaction({
          amount: '1000.00',
          id: 'buy-1',
          kind: PORTFOLIO_TRANSACTION_KINDS.buy,
          portfolioPositionId: 'support-1',
          quantity: null,
        }),
        createTransaction({
          amount: '1200.00',
          id: 'sell-1',
          kind: PORTFOLIO_TRANSACTION_KINDS.sell,
          portfolioPositionId: 'support-1',
          quantity: null,
        }),
      ],
    ).get('support-1');

    expect(costBasis).toMatchObject({
      costBasisCents: 0,
      isMeasurable: true,
      quantity: null,
    });
    expect(costBasis ? isHeldCostBasis(costBasis) : true).toBe(false);
  });

  it('rejects incoherent current value and cost basis pairs', () => {
    expect(
      isCoherentValuedCostBasis(
        { costBasisCents: 100000, isMeasurable: true, quantity: null },
        1000,
      ),
    ).toBe(true);
    expect(
      isCoherentValuedCostBasis(
        { costBasisCents: 100001, isMeasurable: true, quantity: null },
        1000,
      ),
    ).toBe(false);
    expect(
      isCoherentValuedCostBasis(
        { costBasisCents: 0, isMeasurable: true, quantity: null },
        0,
      ),
    ).toBe(true);
  });
});
