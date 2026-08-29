import {
  PORTFOLIO_CORPORATE_ACTION_KINDS,
  PORTFOLIO_CORPORATE_ACTION_QUANTITY_SOURCES,
  PORTFOLIO_CORPORATE_ACTION_SOURCES,
  PORTFOLIO_TRANSACTION_KINDS,
} from '@/lib/constants/portfolio';
import type {
  PortfolioCorporateActionSummary,
  PortfolioPositionSummary,
  PortfolioTransactionSummary,
} from '@/lib/types/portfolio';
import {
  calculatePortfolioAccountCashBalance,
  calculatePortfolioPositionHoldings,
} from './portfolio-ledger';
import { calculatePortfolioPositionMetrics } from './portfolio-position-metrics';
import { calculatePortfolioRealizedGainLoss } from './portfolio-realized-gain-loss';
import { calculatePortfolioInvestmentValueTimeline } from './portfolio-performance';
import { getExpectedPortfolioValuationPositionsAtDate } from './portfolio-valuations';
import {
  isPortfolioCorporateActionRatioValid,
  resolvePortfolioCorporateActionResultingQuantity,
} from './portfolio-corporate-actions';
import {
  calculatePortfolioAccountPositionCostBasis,
  calculatePortfolioAccountPositionCostBasisByDay,
} from './tax/estimates/portfolio-cost-basis';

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
    expect(
      calculatePortfolioPositionMetrics({
        accountKind: 'PEA',
        corporateActions: [action],
        positions: [position],
        transactions: [transaction],
        valuationSnapshots: [],
      }).get(position.id)?.averageCost,
    ).toBe(50);
  });

  it('replays a reverse split and preserves its display-ready total cost', () => {
    const position = createPosition();
    const transaction = createOpeningTransaction();
    const action = createAction({
      kind: PORTFOLIO_CORPORATE_ACTION_KINDS.reverseSplit,
      ratioDenominator: 10,
      ratioNumerator: 1,
      resultingQuantity: '1.00000000',
    });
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

    expect(holdings[0]?.holdingValue).toBe('1.00000000');
    expect(costBasis).toMatchObject({
      costBasisCents: 100_000,
      isMeasurable: true,
      quantity: BigInt(100_000_000),
    });
    expect((costBasis?.costBasisCents ?? 0) / 100).toBe(1000);
    expect(
      calculatePortfolioPositionMetrics({
        accountKind: 'PEA',
        corporateActions: [action],
        positions: [position],
        transactions: [transaction],
        valuationSnapshots: [],
      }).get(position.id)?.averageCost,
    ).toBe(1000);
  });

  it('isolates the cost of a missing fractional unit without inventing proceeds', () => {
    const position = createPosition();
    const action = createAction({
      kind: PORTFOLIO_CORPORATE_ACTION_KINDS.reverseSplit,
      ratioDenominator: 3,
      ratioNumerator: 1,
      resultingQuantity: '3.00000000',
      resultingQuantitySource:
        PORTFOLIO_CORPORATE_ACTION_QUANTITY_SOURCES.reported,
    });
    const costBasis = calculatePortfolioAccountPositionCostBasis(
      'PEA',
      [position],
      [createOpeningTransaction()],
      [action],
    ).get(position.id);

    expect(costBasis).toMatchObject({
      costBasisCents: 90_000,
      isMeasurable: true,
      quantity: BigInt(300_000_000),
    });
  });

  it('credits cash in lieu without deducting the missing fraction twice', () => {
    const position = createPosition();
    const action = createAction({
      cashInLieuAmount: '70.00',
      kind: PORTFOLIO_CORPORATE_ACTION_KINDS.reverseSplit,
      ratioDenominator: 10,
      ratioNumerator: 1,
      resultingQuantity: '3.00000000',
      resultingQuantitySource:
        PORTFOLIO_CORPORATE_ACTION_QUANTITY_SOURCES.reported,
    });
    const cashInLieu = createOpeningTransaction({
      amount: '70.00',
      corporateActionId: action.id,
      id: 'corporate-action-cash:action-1',
      kind: PORTFOLIO_TRANSACTION_KINDS.sell,
      quantity: null,
      unitPrice: null,
    });

    expect(
      calculatePortfolioPositionHoldings(
        'PEA',
        [position],
        [createOpeningTransaction({ quantity: '37.00000000' }), cashInLieu],
        [],
        [action],
      )[0]?.holdingValue,
    ).toBe('3.00000000');
    expect(calculatePortfolioAccountCashBalance('PEA', [cashInLieu])).toBe(
      '70.00',
    );
    expect(
      calculatePortfolioAccountPositionCostBasis(
        'PEA',
        [position],
        [
          createOpeningTransaction({
            amount: '370.00',
            quantity: '37.00000000',
          }),
          cashInLieu,
        ],
        [action],
      ).get(position.id),
    ).toMatchObject({
      costBasisCents: 30_000,
      isMeasurable: true,
      quantity: BigInt(300_000_000),
    });
    expect(
      calculatePortfolioRealizedGainLoss({
        accountKind: 'PEA',
        corporateActions: [action],
        positions: [position],
        transactions: [
          createOpeningTransaction({
            amount: '370.00',
            quantity: '37.00000000',
            unitPrice: '10.00000000',
          }),
          cashInLieu,
        ],
      }),
    ).toMatchObject({
      amount: '0.00',
      removedCostBasisTotal: '70.00',
      salesProceedsTotal: '70.00',
      status: 'complete',
      transactionCount: 1,
    });
  });

  it('keeps TWR and IRR neutral when the cash in lieu equals removed cost', () => {
    const position = createPosition();
    const action = createAction({
      cashInLieuAmount: '70.00',
      effectiveAt: new Date('2026-07-01T00:00:00.000Z'),
      kind: PORTFOLIO_CORPORATE_ACTION_KINDS.reverseSplit,
      ratioDenominator: 10,
      ratioNumerator: 1,
      resultingQuantity: '3.00000000',
      resultingQuantitySource:
        PORTFOLIO_CORPORATE_ACTION_QUANTITY_SOURCES.reported,
    });
    const opening = createOpeningTransaction({
      amount: '370.00',
      quantity: '37.00000000',
      unitPrice: '10.00000000',
    });
    const cashInLieu = createOpeningTransaction({
      amount: '70.00',
      corporateActionId: action.id,
      executedAt: action.effectiveAt,
      id: 'corporate-action-cash:action-1',
      kind: PORTFOLIO_TRANSACTION_KINDS.sell,
      quantity: null,
      unitPrice: null,
    });
    const metrics = calculatePortfolioPositionMetrics({
      accountKind: 'PEA',
      corporateActions: [action],
      positions: [position],
      transactions: [opening, cashInLieu],
      valuationSnapshots: [
        createValuation('valuation-1', '2026-01-01', '370.00'),
        createValuation('valuation-2', '2027-01-02', '300.00'),
      ],
    }).get(position.id);

    expect(metrics?.timeWeightedReturn).toBeCloseTo(0, 8);
    expect(metrics?.internalRateOfReturn).toBeCloseTo(0, 6);
    expect(metrics?.averageCost).toBe(100);
    expect(metrics?.unrealizedGainLossAmount).toBe(0);
  });

  it('marks an unexplained positive adjustment as non measurable', () => {
    const position = createPosition();
    const action = createAction({
      resultingQuantity: '21.00000000',
      resultingQuantitySource:
        PORTFOLIO_CORPORATE_ACTION_QUANTITY_SOURCES.reported,
    });
    const costBasis = calculatePortfolioAccountPositionCostBasis(
      'PEA',
      [position],
      [createOpeningTransaction()],
      [action],
    ).get(position.id);

    expect(costBasis).toMatchObject({ isMeasurable: false });
  });

  it('respects the explicit intraday order between a buy and a sell', () => {
    const position = createPosition();
    const day = new Date('2026-02-01T00:00:00.000Z');
    const action = createAction({ effectiveAt: day, intradayOrder: 1 });
    const buy = createOpeningTransaction({ executedAt: day, intradayOrder: 0 });
    const sell = createOpeningTransaction({
      amount: '1000.00',
      executedAt: day,
      id: 'tx-sell',
      intradayOrder: 2,
      kind: PORTFOLIO_TRANSACTION_KINDS.sell,
      quantity: '10.00000000',
    });

    expect(
      calculatePortfolioPositionHoldings(
        'PEA',
        [position],
        [buy, sell],
        [],
        [action],
      )[0]?.holdingValue,
    ).toBe('10.00000000');
  });

  it('replays successive split and reverse-split events without drift', () => {
    const position = createPosition();
    const split = createAction();
    const reverseSplit = createAction({
      effectiveAt: new Date('2026-03-01T00:00:00.000Z'),
      id: 'action-2',
      kind: PORTFOLIO_CORPORATE_ACTION_KINDS.reverseSplit,
      ratioDenominator: 4,
      ratioNumerator: 1,
      resultingQuantity: '5.00000000',
    });

    expect(
      calculatePortfolioPositionHoldings(
        'PEA',
        [position],
        [createOpeningTransaction()],
        [],
        [split, reverseSplit],
      )[0]?.holdingValue,
    ).toBe('5.00000000');
  });

  it('does not request a new valuation after an exact economically neutral split', () => {
    const holding = calculatePortfolioPositionHoldings(
      'PEA',
      [createPosition()],
      [createOpeningTransaction()],
      [
        {
          portfolioPositionId: 'position-1',
          valuedAt: new Date('2026-01-15T00:00:00.000Z'),
        },
      ],
      [createAction()],
    )[0]!;

    expect(holding.holdingChangeAfterLatestValuation).toBe(false);
    expect(holding.latestHoldingTransactionAt).toEqual(
      new Date('2026-02-01T00:00:00.000Z'),
    );
  });

  it('recognizes legacy reported exact splits from the replayed quantity', () => {
    const holding = calculatePortfolioPositionHoldings(
      'PEA',
      [createPosition()],
      [createOpeningTransaction()],
      [
        {
          portfolioPositionId: 'position-1',
          valuedAt: new Date('2026-01-15T00:00:00.000Z'),
        },
      ],
      [
        createAction({
          quantityBefore: null,
          resultingQuantitySource:
            PORTFOLIO_CORPORATE_ACTION_QUANTITY_SOURCES.reported,
          theoreticalQuantity: null,
        }),
      ],
    )[0]!;

    expect(holding.holdingChangeAfterLatestValuation).toBe(false);
  });

  it('keeps valuation guidance for a reported quantity discrepancy', () => {
    const holding = calculatePortfolioPositionHoldings(
      'PEA',
      [createPosition()],
      [createOpeningTransaction()],
      [
        {
          portfolioPositionId: 'position-1',
          valuedAt: new Date('2026-01-15T00:00:00.000Z'),
        },
      ],
      [
        createAction({
          resultingQuantity: '19.50000000',
          resultingQuantitySource:
            PORTFOLIO_CORPORATE_ACTION_QUANTITY_SOURCES.reported,
          theoreticalQuantity: '20.00000000',
        }),
      ],
    )[0]!;

    expect(holding.holdingChangeAfterLatestValuation).toBe(true);
  });

  it('does not create a realized gain or synthetic sale', () => {
    const position = createPosition();
    expect(
      calculatePortfolioRealizedGainLoss({
        accountKind: 'PEA',
        corporateActions: [createAction()],
        positions: [position],
        transactions: [createOpeningTransaction()],
      }),
    ).toBeNull();
  });

  it('keeps historical cost-basis timelines neutral across a split', () => {
    const position = createPosition();
    const byDay = calculatePortfolioAccountPositionCostBasisByDay(
      'PEA',
      [position],
      [createOpeningTransaction()],
      ['2026-01-15', '2026-02-15'],
      [createAction()],
    );

    expect(byDay.get('2026-01-15')?.get(position.id)).toMatchObject({
      costBasisCents: 100_000,
      quantity: BigInt(1_000_000_000),
    });
    expect(byDay.get('2026-02-15')?.get(position.id)).toMatchObject({
      costBasisCents: 100_000,
      quantity: BigInt(2_000_000_000),
    });
  });

  it('does not create a jump in the invested-value timeline', () => {
    const position = createPosition();
    const timeline = calculatePortfolioInvestmentValueTimeline([
      {
        accountKind: 'PEA',
        corporateActions: [createAction()],
        positions: [position],
        transactions: [createOpeningTransaction()],
        valuationSnapshots: [
          createValuation('valuation-1', '2026-01-15', '1000.00'),
          createValuation('valuation-2', '2026-02-15', '1000.00'),
        ],
      },
    ]);

    expect(timeline).toEqual([
      expect.objectContaining({
        investedValue: '1000.00',
        totalValue: '1000.00',
      }),
      expect.objectContaining({
        investedValue: '1000.00',
        totalValue: '1000.00',
      }),
    ]);
  });

  it('uses the split when deciding valuation coverage after a partial sale', () => {
    const position = createPosition();
    const sell = createOpeningTransaction({
      amount: '750.00',
      executedAt: new Date('2026-02-10T00:00:00.000Z'),
      id: 'tx-sell',
      intradayOrder: 2,
      kind: PORTFOLIO_TRANSACTION_KINDS.sell,
      quantity: '15.00000000',
    });
    const expected = getExpectedPortfolioValuationPositionsAtDate(
      'PEA',
      [position],
      [createOpeningTransaction(), sell],
      [],
      new Date('2026-02-15T00:00:00.000Z'),
      [createAction({ intradayOrder: 1 })],
    );

    expect(expected.map((item) => item.id)).toEqual(['position-1']);
  });
});

function createValuation(id: string, day: string, value: string) {
  const date = new Date(`${day}T00:00:00.000Z`);
  return {
    createdAt: date,
    id,
    portfolioPositionId: 'position-1',
    positionAssetType: 'STOCK' as const,
    positionLabel: 'Action Test',
    positionSymbol: 'TEST',
    source: 'MANUAL' as const,
    updatedAt: date,
    valuedAt: date,
    value,
  };
}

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

function createOpeningTransaction(
  overrides: Partial<PortfolioTransactionSummary> = {},
): PortfolioTransactionSummary {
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
    ...overrides,
  };
}

function createAction(
  overrides: Partial<PortfolioCorporateActionSummary> = {},
): PortfolioCorporateActionSummary {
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
    ...overrides,
  };
}
