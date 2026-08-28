import {
  PORTFOLIO_CORPORATE_ACTION_KINDS,
  PORTFOLIO_CORPORATE_ACTION_QUANTITY_SOURCES,
  PORTFOLIO_CORPORATE_ACTION_SOURCES,
} from '@/lib/constants/portfolio';
import type {
  PortfolioCorporateActionSummary,
  PortfolioPositionSummary,
  PortfolioTransactionSummary,
} from '@/lib/types/portfolio';
import { calculatePortfolioPositionHoldings } from './portfolio-ledger';
import {
  isPortfolioCorporateActionRatioValid,
  resolvePortfolioCorporateActionResultingQuantity,
} from './portfolio-corporate-actions';
import { calculatePortfolioAccountPositionCostBasis } from './tax/estimates/portfolio-cost-basis';

describe('portfolio corporate actions', () => {
  it('enforces ratio direction', () => {
    expect(isPortfolioCorporateActionRatioValid('SPLIT', 2, 1)).toBe(true);
    expect(isPortfolioCorporateActionRatioValid('SPLIT', 1, 2)).toBe(false);
    expect(isPortfolioCorporateActionRatioValid('REVERSE_SPLIT', 1, 10)).toBe(
      true,
    );
    expect(isPortfolioCorporateActionRatioValid('REVERSE_SPLIT', 10, 1)).toBe(
      false,
    );
    expect(isPortfolioCorporateActionRatioValid('SPLIT', 1, 1)).toBe(false);
  });

  it('distinguishes calculated and reported quantities', () => {
    expect(
      resolvePortfolioCorporateActionResultingQuantity('10.00000000', {
        ratioDenominator: 1,
        ratioNumerator: 2,
        resultingQuantity: null,
      }),
    ).toEqual({ quantity: '20.00000000', source: 'CALCULATED' });
    expect(
      resolvePortfolioCorporateActionResultingQuantity('10.00000000', {
        ratioDenominator: 1,
        ratioNumerator: 2,
        resultingQuantity: '19.00000000',
      }),
    ).toEqual({ quantity: '19.00000000', source: 'REPORTED' });
  });

  it('replays a split in holdings and preserves total cost basis', () => {
    const position = createPosition();
    const transaction = createOpeningTransaction();
    const action = createAction();
    const holdings = calculatePortfolioPositionHoldings(
      'PEA',
      [position],
      [transaction],
      [],
      [action],
    );
    const costBasis = calculatePortfolioAccountPositionCostBasis(
      'PEA',
      [position],
      [transaction],
      [action],
    ).get(position.id);

    expect(holdings[0]?.holdingValue).toBe('20.00000000');
    expect(costBasis).toEqual({
      costBasisCents: 100_000,
      isMeasurable: true,
      quantity: BigInt(2_000_000_000),
    });
  });
});

function createPosition(): PortfolioPositionSummary {
  const now = new Date('2026-01-01T00:00:00.000Z');
  return {
    assetType: 'STOCK',
    createdAt: now,
    id: 'position-1',
    isin: null,
    label: 'Action Test',
    symbol: 'TEST',
    updatedAt: now,
  };
}

function createOpeningTransaction(): PortfolioTransactionSummary {
  const now = new Date('2026-01-01T00:00:00.000Z');
  return {
    amount: '1000.00',
    assetIsin: null,
    assetLabel: 'Action Test',
    assetSymbol: 'TEST',
    assetType: 'STOCK',
    createdAt: now,
    currency: 'EUR',
    description: null,
    executedAt: now,
    feeAmount: null,
    id: 'tx-1',
    intradayOrder: 0,
    kind: 'POSITION_OPENING',
    portfolioPositionId: 'position-1',
    quantity: '10.00000000',
    transactionGroupId: null,
    unitPrice: '100.00000000',
    updatedAt: now,
  };
}

function createAction(): PortfolioCorporateActionSummary {
  const now = new Date('2026-02-01T00:00:00.000Z');
  return {
    createdAt: now,
    description: null,
    effectiveAt: now,
    externalId: null,
    id: 'action-1',
    intradayOrder: 0,
    kind: PORTFOLIO_CORPORATE_ACTION_KINDS.split,
    portfolioAccountId: 'account-1',
    portfolioPositionId: 'position-1',
    positionLabel: 'Action Test',
    positionSymbol: 'TEST',
    ratioDenominator: 1,
    ratioNumerator: 2,
    resultingQuantity: '20.00000000',
    resultingQuantitySource:
      PORTFOLIO_CORPORATE_ACTION_QUANTITY_SOURCES.calculated,
    source: PORTFOLIO_CORPORATE_ACTION_SOURCES.manual,
    updatedAt: now,
  };
}
