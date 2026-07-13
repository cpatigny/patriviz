import { describe, expect, it } from '@jest/globals';

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_POSITION_ASSET_TYPES,
  PORTFOLIO_TRANSACTION_KINDS,
} from '@/lib/constants/portfolio';
import {
  createPortfolioPositionSummary as createPosition,
  createPortfolioTransactionSummary as createTransaction,
  createPortfolioValuationSnapshotSummary as createSnapshot,
} from '@/tests/support/portfolio-builders';

import { calculatePortfolioRealizedGainLoss } from './portfolio-realized-gain-loss';

describe('portfolio realized gain/loss', () => {
  it('calculates a partial quantity sell with weighted-average cost basis', () => {
    expect(
      calculatePortfolioRealizedGainLoss({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
        positions: [createPosition({ id: 'position-1' })],
        transactions: [
          createTransaction({
            amount: '1000.00',
            executedAt: new Date('2026-01-01T00:00:00.000Z'),
            id: 'buy-1',
            kind: PORTFOLIO_TRANSACTION_KINDS.buy,
            portfolioPositionId: 'position-1',
            quantity: '10.00000000',
          }),
          createTransaction({
            amount: '700.00',
            executedAt: new Date('2026-02-01T00:00:00.000Z'),
            feeAmount: '5.00',
            id: 'sell-1',
            kind: PORTFOLIO_TRANSACTION_KINDS.sell,
            portfolioPositionId: 'position-1',
            quantity: '4.00000000',
          }),
        ],
      }),
    ).toEqual({
      amount: '300.00',
      directFeesTotal: '5.00',
      excludedCount: 0,
      removedCostBasisTotal: '400.00',
      salesProceedsTotal: '700.00',
      status: 'complete',
      transactionCount: 1,
    });
  });

  it('keeps realized losses and zero net realized activity visible', () => {
    expect(
      calculatePortfolioRealizedGainLoss({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
        positions: [createPosition({ id: 'position-1' })],
        transactions: [
          createTransaction({
            amount: '1000.00',
            executedAt: new Date('2026-01-01T00:00:00.000Z'),
            id: 'buy-1',
            kind: PORTFOLIO_TRANSACTION_KINDS.buy,
            portfolioPositionId: 'position-1',
            quantity: '10.00000000',
          }),
          createTransaction({
            amount: '600.00',
            executedAt: new Date('2026-02-01T00:00:00.000Z'),
            id: 'sell-gain',
            kind: PORTFOLIO_TRANSACTION_KINDS.sell,
            portfolioPositionId: 'position-1',
            quantity: '5.00000000',
          }),
          createTransaction({
            amount: '400.00',
            executedAt: new Date('2026-03-01T00:00:00.000Z'),
            id: 'sell-loss',
            kind: PORTFOLIO_TRANSACTION_KINDS.sell,
            portfolioPositionId: 'position-1',
            quantity: '5.00000000',
          }),
        ],
      }),
    ).toMatchObject({
      amount: '0.00',
      status: 'complete',
      transactionCount: 2,
    });
  });

  it('calculates a total quantity sell by removing the full remaining cost basis', () => {
    expect(
      calculatePortfolioRealizedGainLoss({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
        positions: [createPosition({ id: 'position-1' })],
        transactions: [
          createTransaction({
            amount: '1000.01',
            executedAt: new Date('2026-01-01T00:00:00.000Z'),
            id: 'buy-1',
            kind: PORTFOLIO_TRANSACTION_KINDS.buy,
            portfolioPositionId: 'position-1',
            quantity: '3.00000000',
          }),
          createTransaction({
            amount: '1200.00',
            executedAt: new Date('2026-02-01T00:00:00.000Z'),
            id: 'sell-all',
            kind: PORTFOLIO_TRANSACTION_KINDS.sell,
            portfolioPositionId: 'position-1',
            quantity: '3.00000000',
          }),
        ],
      }),
    ).toMatchObject({
      amount: '199.99',
      removedCostBasisTotal: '1000.01',
      salesProceedsTotal: '1200.00',
      status: 'complete',
    });
  });

  it('uses executedAt, createdAt, then id to order same-day transactions', () => {
    expect(
      calculatePortfolioRealizedGainLoss({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
        positions: [createPosition({ id: 'position-1' })],
        transactions: [
          createTransaction({
            amount: '700.00',
            createdAt: new Date('2026-01-01T10:00:00.000Z'),
            executedAt: new Date('2026-01-01T00:00:00.000Z'),
            id: 'sell-after-buy',
            kind: PORTFOLIO_TRANSACTION_KINDS.sell,
            portfolioPositionId: 'position-1',
            quantity: '5.00000000',
          }),
          createTransaction({
            amount: '1000.00',
            createdAt: new Date('2026-01-01T09:00:00.000Z'),
            executedAt: new Date('2026-01-01T00:00:00.000Z'),
            id: 'buy-before-sell',
            kind: PORTFOLIO_TRANSACTION_KINDS.buy,
            portfolioPositionId: 'position-1',
            quantity: '10.00000000',
          }),
        ],
      }),
    ).toMatchObject({
      amount: '200.00',
      removedCostBasisTotal: '500.00',
      status: 'complete',
      transactionCount: 1,
    });
  });

  it('excludes a same-day sell ordered before the same-day buy and invalidates the position', () => {
    expect(
      calculatePortfolioRealizedGainLoss({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
        positions: [createPosition({ id: 'position-1' })],
        transactions: [
          createTransaction({
            amount: '700.00',
            createdAt: new Date('2026-01-01T09:00:00.000Z'),
            executedAt: new Date('2026-01-01T00:00:00.000Z'),
            id: 'sell-before-buy',
            kind: PORTFOLIO_TRANSACTION_KINDS.sell,
            portfolioPositionId: 'position-1',
            quantity: '5.00000000',
          }),
          createTransaction({
            amount: '1000.00',
            createdAt: new Date('2026-01-01T10:00:00.000Z'),
            executedAt: new Date('2026-01-01T00:00:00.000Z'),
            id: 'buy-after-sell',
            kind: PORTFOLIO_TRANSACTION_KINDS.buy,
            portfolioPositionId: 'position-1',
            quantity: '10.00000000',
          }),
          createTransaction({
            amount: '100.00',
            executedAt: new Date('2026-02-01T00:00:00.000Z'),
            id: 'later-sell',
            kind: PORTFOLIO_TRANSACTION_KINDS.sell,
            portfolioPositionId: 'position-1',
            quantity: '1.00000000',
          }),
        ],
      }),
    ).toMatchObject({
      amount: null,
      excludedCount: 2,
      status: 'not_computable',
      transactionCount: 0,
    });
  });

  it('excludes an oversized sell and invalidates later sells for the position', () => {
    expect(
      calculatePortfolioRealizedGainLoss({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
        positions: [createPosition({ id: 'position-1' })],
        transactions: [
          createTransaction({
            amount: '500.00',
            executedAt: new Date('2026-01-01T00:00:00.000Z'),
            id: 'buy-1',
            kind: PORTFOLIO_TRANSACTION_KINDS.buy,
            portfolioPositionId: 'position-1',
            quantity: '5.00000000',
          }),
          createTransaction({
            amount: '700.00',
            executedAt: new Date('2026-02-01T00:00:00.000Z'),
            id: 'oversell',
            kind: PORTFOLIO_TRANSACTION_KINDS.sell,
            portfolioPositionId: 'position-1',
            quantity: '7.00000000',
          }),
          createTransaction({
            amount: '100.00',
            executedAt: new Date('2026-03-01T00:00:00.000Z'),
            id: 'later-sell',
            kind: PORTFOLIO_TRANSACTION_KINDS.sell,
            portfolioPositionId: 'position-1',
            quantity: '1.00000000',
          }),
        ],
      }),
    ).toEqual({
      amount: null,
      directFeesTotal: null,
      excludedCount: 2,
      removedCostBasisTotal: null,
      salesProceedsTotal: null,
      status: 'not_computable',
      transactionCount: 0,
    });
  });

  it('excludes an incomplete opening position and invalidates later sells', () => {
    expect(
      calculatePortfolioRealizedGainLoss({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
        positions: [createPosition({ id: 'position-1' })],
        transactions: [
          createTransaction({
            amount: '1000.00',
            executedAt: new Date('2026-01-01T00:00:00.000Z'),
            id: 'opening-without-quantity',
            kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
            portfolioPositionId: 'position-1',
            quantity: null,
          }),
          createTransaction({
            amount: '100.00',
            executedAt: new Date('2026-02-01T00:00:00.000Z'),
            id: 'sell-1',
            kind: PORTFOLIO_TRANSACTION_KINDS.sell,
            portfolioPositionId: 'position-1',
            quantity: '1.00000000',
          }),
        ],
      }),
    ).toEqual({
      amount: null,
      directFeesTotal: null,
      excludedCount: 1,
      removedCostBasisTotal: null,
      salesProceedsTotal: null,
      status: 'not_computable',
      transactionCount: 0,
    });
  });

  it('keeps invalidity isolated to the affected position', () => {
    expect(
      calculatePortfolioRealizedGainLoss({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
        positions: [
          createPosition({ id: 'invalid-position' }),
          createPosition({ id: 'valid-position' }),
        ],
        transactions: [
          createTransaction({
            amount: '100.00',
            executedAt: new Date('2026-01-01T00:00:00.000Z'),
            id: 'invalid-sell',
            kind: PORTFOLIO_TRANSACTION_KINDS.sell,
            portfolioPositionId: 'invalid-position',
            quantity: '1.00000000',
          }),
          createTransaction({
            amount: '500.00',
            executedAt: new Date('2026-01-01T00:00:00.000Z'),
            id: 'valid-buy',
            kind: PORTFOLIO_TRANSACTION_KINDS.buy,
            portfolioPositionId: 'valid-position',
            quantity: '5.00000000',
          }),
          createTransaction({
            amount: '300.00',
            executedAt: new Date('2026-02-01T00:00:00.000Z'),
            id: 'valid-sell',
            kind: PORTFOLIO_TRANSACTION_KINDS.sell,
            portfolioPositionId: 'valid-position',
            quantity: '2.00000000',
          }),
        ],
      }),
    ).toMatchObject({
      amount: '100.00',
      excludedCount: 1,
      removedCostBasisTotal: '200.00',
      salesProceedsTotal: '300.00',
      status: 'partial',
      transactionCount: 1,
    });
  });

  it('ignores cash movements, income, independent fees, and unpositioned sells', () => {
    expect(
      calculatePortfolioRealizedGainLoss({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
        positions: [createPosition({ id: 'position-1' })],
        transactions: [
          createTransaction({
            amount: '1000.00',
            id: 'cash-deposit',
            kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
          }),
          createTransaction({
            amount: '300.00',
            id: 'cash-withdrawal',
            kind: PORTFOLIO_TRANSACTION_KINDS.cashWithdrawal,
          }),
          createTransaction({
            amount: '50.00',
            id: 'dividend',
            kind: PORTFOLIO_TRANSACTION_KINDS.dividend,
            portfolioPositionId: 'position-1',
          }),
          createTransaction({
            amount: '5.00',
            id: 'fee',
            kind: PORTFOLIO_TRANSACTION_KINDS.fee,
            portfolioPositionId: 'position-1',
          }),
          createTransaction({
            amount: '200.00',
            id: 'unpositioned-sell',
            kind: PORTFOLIO_TRANSACTION_KINDS.sell,
            quantity: '1.00000000',
          }),
        ],
      }),
    ).toBeNull();
  });

  it('calculates arbitrage-out realized gain and arbitrage-in target cost independently', () => {
    expect(
      calculatePortfolioRealizedGainLoss({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
        positions: [
          createPosition({ id: 'source-position' }),
          createPosition({ id: 'target-position' }),
        ],
        transactions: [
          createTransaction({
            amount: '800.00',
            executedAt: new Date('2026-01-01T00:00:00.000Z'),
            id: 'source-buy',
            kind: PORTFOLIO_TRANSACTION_KINDS.buy,
            portfolioPositionId: 'source-position',
            quantity: '8.00000000',
          }),
          createTransaction({
            amount: '1000.00',
            executedAt: new Date('2026-02-01T00:00:00.000Z'),
            feeAmount: '5.00',
            id: 'source-arbitrage-out',
            kind: PORTFOLIO_TRANSACTION_KINDS.arbitrageOut,
            portfolioPositionId: 'source-position',
            quantity: '8.00000000',
          }),
          createTransaction({
            amount: '995.00',
            executedAt: new Date('2026-02-01T00:00:00.000Z'),
            id: 'target-arbitrage-in',
            kind: PORTFOLIO_TRANSACTION_KINDS.arbitrageIn,
            portfolioPositionId: 'target-position',
            quantity: '10.00000000',
          }),
          createTransaction({
            amount: '110.00',
            executedAt: new Date('2026-03-01T00:00:00.000Z'),
            id: 'target-sell',
            kind: PORTFOLIO_TRANSACTION_KINDS.sell,
            portfolioPositionId: 'target-position',
            quantity: '1.00000000',
          }),
        ],
      }),
    ).toMatchObject({
      amount: '210.50',
      directFeesTotal: '5.00',
      removedCostBasisTotal: '899.50',
      salesProceedsTotal: '1110.00',
      status: 'complete',
      transactionCount: 2,
    });
  });

  it('calculates amount-only exits from a reliable prior valuation', () => {
    expect(
      calculatePortfolioRealizedGainLoss({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
        positions: [
          createPosition({
            assetType: PORTFOLIO_POSITION_ASSET_TYPES.euroFund,
            id: 'support-1',
          }),
        ],
        transactions: [
          createTransaction({
            amount: '10000.00',
            executedAt: new Date('2026-01-01T00:00:00.000Z'),
            id: 'buy-1',
            kind: PORTFOLIO_TRANSACTION_KINDS.buy,
            portfolioPositionId: 'support-1',
            quantity: null,
          }),
          createTransaction({
            amount: '3000.00',
            executedAt: new Date('2026-03-01T00:00:00.000Z'),
            id: 'sell-1',
            kind: PORTFOLIO_TRANSACTION_KINDS.sell,
            portfolioPositionId: 'support-1',
            quantity: null,
          }),
        ],
        valuationSnapshots: [
          createSnapshot({
            id: 'valuation-1',
            portfolioPositionId: 'support-1',
            valuedAt: new Date('2026-02-28T00:00:00.000Z'),
            value: '12000.00',
          }),
        ],
      }),
    ).toMatchObject({
      amount: '500.00',
      removedCostBasisTotal: '2500.00',
      salesProceedsTotal: '3000.00',
      status: 'complete',
    });
  });

  it('excludes amount-only exits above the prior valuation tolerance', () => {
    expect(
      calculatePortfolioRealizedGainLoss({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
        positions: [
          createPosition({
            assetType: PORTFOLIO_POSITION_ASSET_TYPES.euroFund,
            id: 'support-1',
          }),
        ],
        transactions: [
          createTransaction({
            amount: '800.00',
            executedAt: new Date('2026-01-01T00:00:00.000Z'),
            id: 'buy-1',
            kind: PORTFOLIO_TRANSACTION_KINDS.buy,
            portfolioPositionId: 'support-1',
            quantity: null,
          }),
          createTransaction({
            amount: '1000.02',
            executedAt: new Date('2026-03-01T00:00:00.000Z'),
            id: 'sell-above-value',
            kind: PORTFOLIO_TRANSACTION_KINDS.sell,
            portfolioPositionId: 'support-1',
            quantity: null,
          }),
        ],
        valuationSnapshots: [
          createSnapshot({
            id: 'valuation-1',
            portfolioPositionId: 'support-1',
            valuedAt: new Date('2026-02-28T00:00:00.000Z'),
            value: '1000.00',
          }),
        ],
      }),
    ).toMatchObject({
      amount: null,
      excludedCount: 1,
      status: 'not_computable',
      transactionCount: 0,
    });
  });

  it('allows amount-only exits within the one-cent prior valuation tolerance', () => {
    expect(
      calculatePortfolioRealizedGainLoss({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
        positions: [
          createPosition({
            assetType: PORTFOLIO_POSITION_ASSET_TYPES.euroFund,
            id: 'support-1',
          }),
        ],
        transactions: [
          createTransaction({
            amount: '800.00',
            executedAt: new Date('2026-01-01T00:00:00.000Z'),
            id: 'buy-1',
            kind: PORTFOLIO_TRANSACTION_KINDS.buy,
            portfolioPositionId: 'support-1',
            quantity: null,
          }),
          createTransaction({
            amount: '1000.01',
            executedAt: new Date('2026-03-01T00:00:00.000Z'),
            id: 'sell-at-tolerance',
            kind: PORTFOLIO_TRANSACTION_KINDS.sell,
            portfolioPositionId: 'support-1',
            quantity: null,
          }),
        ],
        valuationSnapshots: [
          createSnapshot({
            id: 'valuation-1',
            portfolioPositionId: 'support-1',
            valuedAt: new Date('2026-02-28T00:00:00.000Z'),
            value: '1000.00',
          }),
        ],
      }),
    ).toMatchObject({
      amount: '200.01',
      removedCostBasisTotal: '800.00',
      salesProceedsTotal: '1000.01',
      status: 'complete',
    });
  });

  it('requires amount-only valuation coverage after the previous movement', () => {
    expect(
      calculatePortfolioRealizedGainLoss({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
        positions: [
          createPosition({
            assetType: PORTFOLIO_POSITION_ASSET_TYPES.euroFund,
            id: 'support-1',
          }),
        ],
        transactions: [
          createTransaction({
            amount: '1000.00',
            executedAt: new Date('2026-01-01T00:00:00.000Z'),
            id: 'buy-1',
            kind: PORTFOLIO_TRANSACTION_KINDS.buy,
            portfolioPositionId: 'support-1',
            quantity: null,
          }),
          createTransaction({
            amount: '500.00',
            executedAt: new Date('2026-02-01T00:00:00.000Z'),
            id: 'buy-2',
            kind: PORTFOLIO_TRANSACTION_KINDS.buy,
            portfolioPositionId: 'support-1',
            quantity: null,
          }),
          createTransaction({
            amount: '300.00',
            executedAt: new Date('2026-03-01T00:00:00.000Z'),
            id: 'sell-1',
            kind: PORTFOLIO_TRANSACTION_KINDS.sell,
            portfolioPositionId: 'support-1',
            quantity: null,
          }),
        ],
        valuationSnapshots: [
          createSnapshot({
            id: 'stale-valuation',
            portfolioPositionId: 'support-1',
            valuedAt: new Date('2026-01-31T00:00:00.000Z'),
            value: '1100.00',
          }),
        ],
      }),
    ).toMatchObject({
      amount: null,
      excludedCount: 1,
      status: 'not_computable',
      transactionCount: 0,
    });
  });

  it('excludes amount-only exits with same-day valuations and invalidates later exits', () => {
    expect(
      calculatePortfolioRealizedGainLoss({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
        positions: [
          createPosition({
            assetType: PORTFOLIO_POSITION_ASSET_TYPES.euroFund,
            id: 'support-1',
          }),
        ],
        transactions: [
          createTransaction({
            amount: '10000.00',
            executedAt: new Date('2026-01-01T00:00:00.000Z'),
            id: 'buy-1',
            kind: PORTFOLIO_TRANSACTION_KINDS.buy,
            portfolioPositionId: 'support-1',
            quantity: null,
          }),
          createTransaction({
            amount: '3000.00',
            executedAt: new Date('2026-03-01T00:00:00.000Z'),
            id: 'sell-1',
            kind: PORTFOLIO_TRANSACTION_KINDS.sell,
            portfolioPositionId: 'support-1',
            quantity: null,
          }),
          createTransaction({
            amount: '1000.00',
            executedAt: new Date('2026-04-01T00:00:00.000Z'),
            id: 'sell-2',
            kind: PORTFOLIO_TRANSACTION_KINDS.sell,
            portfolioPositionId: 'support-1',
            quantity: null,
          }),
        ],
        valuationSnapshots: [
          createSnapshot({
            id: 'same-day-valuation',
            portfolioPositionId: 'support-1',
            valuedAt: new Date('2026-03-01T00:00:00.000Z'),
            value: '12000.00',
          }),
        ],
      }),
    ).toMatchObject({
      amount: null,
      excludedCount: 2,
      status: 'not_computable',
      transactionCount: 0,
    });
  });
});
