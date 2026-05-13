import { describe, expect, it } from '@jest/globals';

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_POSITION_ASSET_TYPES,
  PORTFOLIO_TRANSACTION_KINDS,
} from '@/lib/constants/portfolio';
import type {
  PortfolioPositionSummary,
  PortfolioTransactionSummary,
} from '@/lib/types/portfolio';

import {
  calculatePortfolioAccountPositionCostBasis,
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

function createPosition(
  input: Partial<PortfolioPositionSummary> & { id: string },
): PortfolioPositionSummary {
  const { id, ...overrides } = input;

  return {
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
    bondCouponRate: null,
    bondIssuer: null,
    bondMaturityDate: null,
    bondNominalValue: null,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    cryptoCustody: null,
    cryptoNetwork: null,
    fundProvider: null,
    fundShareClass: null,
    id,
    isin: null,
    isArchived: false,
    label: 'Position',
    scpiSharePrice: null,
    scpiWithdrawalPrice: null,
    symbol: null,
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  };
}

function createTransaction(
  input: Partial<PortfolioTransactionSummary> & {
    id: string;
    kind: PortfolioTransactionSummary['kind'];
    portfolioPositionId: string;
  },
): PortfolioTransactionSummary {
  const { id, kind, portfolioPositionId, ...overrides } = input;

  return {
    amount: '0.00',
    assetIsin: null,
    assetLabel: null,
    assetSymbol: null,
    assetType: null,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    currency: 'EUR',
    description: null,
    executedAt: new Date('2026-01-01T00:00:00.000Z'),
    feeAmount: null,
    id,
    kind,
    portfolioPositionId,
    quantity: null,
    transactionGroupId: null,
    unitPrice: null,
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  };
}
