import { aggregateJsonSchema } from './portfolio-analytics-schemas';
import { nextAnalyticsCutover } from './portfolio-analytics-validity';
import { describe, expect, it } from '@jest/globals';

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_POSITION_ASSET_TYPES,
  PORTFOLIO_TRANSACTION_KINDS,
  PORTFOLIO_VALUATION_SOURCES,
} from '@/lib/constants/portfolio';
import type {
  PortfolioAccountSummary,
  PortfolioPositionSummary,
  PortfolioTransactionSummary,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';
import {
  calculatePortfolioAccountAnalyticsAggregate,
  calculatePortfolioProfileAnalyticsAggregate,
  createPortfolioAggregateCurrentWealthTimeline,
} from './portfolio-analytics-aggregate-service';

const ESTIMATED_AT = new Date('2026-06-08T10:00:00.000Z');

describe('portfolio analytics aggregate service', () => {
  it('expires no later than the next PEA anniversary and fiscal year', () => {
    expect(
      nextAnalyticsCutover(new Date('2026-03-20'), new Date('2021-03-21'), []),
    ).toBe('2026-03-21T00:00:00.000Z');
    expect(
      nextAnalyticsCutover(new Date('2026-03-21'), new Date('2021-03-21'), []),
    ).toBe('2027-01-01T00:00:00.000Z');
  });

  it.each([
    { sellOrder: 1, buyOrder: 2, remaining: '0.00' },
    { sellOrder: 2, buyOrder: 1, remaining: '1200.00' },
  ])(
    'uses the marked unit price until the lot closes (sale order $sellOrder)',
    ({ sellOrder, buyOrder, remaining }) => {
      const support = { portfolioPositionId: 'position-1', quantity: '10' };
      const trades = { ...support, executedAt: new Date('2026-03-01') };
      const result = calculatePortfolioAccountAnalyticsAggregate({
        account: createAccount({ kind: PORTFOLIO_ACCOUNT_KINDS.pea }),
        positions: [createPosition()],
        estimatedAt: ESTIMATED_AT,
        taxLots: [],
        transactions: [
          createTransaction({ id: 'cash', amount: '2000.00' }),
          createTransaction({
            ...support,
            id: 'buy',
            kind: PORTFOLIO_TRANSACTION_KINDS.buy,
          }),
          createTransaction({
            ...trades,
            id: 'a-rebuy',
            intradayOrder: buyOrder,
            kind: PORTFOLIO_TRANSACTION_KINDS.buy,
          }),
          createTransaction({
            ...trades,
            id: 'z-sale',
            intradayOrder: sellOrder,
            kind: PORTFOLIO_TRANSACTION_KINDS.sell,
          }),
        ],
        valuationSnapshots: [createSnapshot({ value: '1200.00' })],
      });
      expect(result.latestPositionValue).toBe(remaining);
      if (sellOrder === 1) expect(result.unrealizedGainLossAmount).toBeNull();
    },
  );
  it.each([false, true])(
    'removes disposed ETF value from wealth and PEA tax basis after replacement (archived %s)',
    (isArchived) => {
      const transactions = [
        createTransaction({ id: 'cash' }),
        createTransaction({
          kind: PORTFOLIO_TRANSACTION_KINDS.buy,
          id: 'buy',
          portfolioPositionId: 'position-1',
          quantity: '10',
        }),
        createTransaction({
          kind: PORTFOLIO_TRANSACTION_KINDS.sell,
          id: 'sell',
          portfolioPositionId: 'position-1',
          amount: '1200.00',
          quantity: '10',
          executedAt: new Date('2026-03-01'),
        }),
      ];
      const input = {
        account: createAccount({ kind: PORTFOLIO_ACCOUNT_KINDS.pea }),
        positions: [createPosition({ isArchived })],
        estimatedAt: ESTIMATED_AT,
        taxLots: [],
        transactions,
        valuationSnapshots: [createSnapshot({ value: '1200.00' })],
      };
      expect(calculatePortfolioAccountAnalyticsAggregate(input)).toMatchObject({
        latestTotalValue: '1200.00',
        latestPositionValue: '0.00',
        cashBalance: '1200.00',
        realizedGainLossAmount: '200.00',
        assetAllocation: { totalValue: '1200.00' },
      });
      const result = calculatePortfolioAccountAnalyticsAggregate({
        ...input,
        positions: [...input.positions, createPosition({ id: 'position-2' })],
        transactions: [
          ...transactions,
          createTransaction({
            id: 'replacement',
            kind: PORTFOLIO_TRANSACTION_KINDS.buy,
            portfolioPositionId: 'position-2',
            quantity: '4',
            amount: '1200.00',
            executedAt: new Date('2026-03-02'),
          }),
        ],
        valuationSnapshots: [
          ...input.valuationSnapshots,
          createSnapshot({
            id: 'snapshot-2',
            portfolioPositionId: 'position-2',
            valuedAt: new Date('2026-03-03'),
            value: '1200.00',
          }),
        ],
      });
      expect(aggregateJsonSchema.safeParse(result).success).toBe(true);
      expect(
        result.taxTrackingSummary?.accountEstimates[0]?.taxableGainCents,
      ).toBe(20000);
      expect(result).toMatchObject({
        latestTotalValue: '1200.00',
        cashBalance: '0.00',
        assetAllocation: { totalValue: '1200.00' },
        realizedGainLossAmount: '200.00',
        unrealizedGainLossAmount: '0.00',
      });
    },
  );

  it('calculates zero account analytics for an empty account', () => {
    expect(
      calculatePortfolioAccountAnalyticsAggregate({
        account: createAccount(),
        estimatedAt: ESTIMATED_AT,
        positions: [],
        taxLots: [],
        transactions: [],
        valuationSnapshots: [],
      }),
    ).toMatchObject({
      annualPerformance: {
        method: 'NOT_COMPUTABLE',
        rows: [],
      },
      assetAllocation: {
        families: [],
        hiddenSupportCount: 0,
        supports: [],
        totalSupportCount: 0,
        totalValue: '0.00',
      },
      cashBalance: '0.00',
      feesTotal: '0.00',
      incomeTotal: '0.00',
      latestCashBalance: null,
      latestPositionValue: null,
      latestTotalValue: null,
      latestValuedAt: null,
      netCashContributions: '0.00',
      portfolioAccountId: 'account-1',
      taxTrackingSummary: null,
      unrealizedGainLossAmount: null,
      unrealizedGainLossRate: null,
    });
  });

  it('calculates current cash, contributions, income, fees, and valuation totals', () => {
    const account = createAccount();
    const positions = [createPosition()];
    const transactions = [
      createTransaction({
        amount: '1000.00',
        executedAt: new Date('2026-01-01T00:00:00.000Z'),
        id: 'deposit-1',
        kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
      }),
      createTransaction({
        amount: '400.00',
        executedAt: new Date('2026-01-02T00:00:00.000Z'),
        feeAmount: '5.00',
        id: 'buy-1',
        kind: PORTFOLIO_TRANSACTION_KINDS.buy,
        portfolioPositionId: 'position-1',
        quantity: '4',
        unitPrice: '100.00',
      }),
      createTransaction({
        amount: '25.00',
        assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
        executedAt: new Date('2026-02-01T00:00:00.000Z'),
        id: 'dividend-1',
        kind: PORTFOLIO_TRANSACTION_KINDS.dividend,
        portfolioPositionId: 'position-1',
      }),
      createTransaction({
        amount: '3.00',
        executedAt: new Date('2026-02-02T00:00:00.000Z'),
        id: 'fee-1',
        kind: PORTFOLIO_TRANSACTION_KINDS.fee,
      }),
    ];
    const valuationSnapshots = [
      createSnapshot({
        value: '480.00',
        valuedAt: new Date('2026-03-01T00:00:00.000Z'),
      }),
    ];

    expect(
      calculatePortfolioAccountAnalyticsAggregate({
        account,
        estimatedAt: ESTIMATED_AT,
        positions,
        taxLots: [],
        transactions,
        valuationSnapshots,
      }),
    ).toMatchObject({
      annualPerformance: {
        method: 'NOT_COMPUTABLE',
        rows: [
          expect.objectContaining({
            method: 'NOT_COMPUTABLE',
            status: 'missing_start_value',
            year: 2026,
          }),
        ],
      },
      assetAllocation: expect.objectContaining({
        families: [
          expect.objectContaining({
            family: 'cash',
            totalValue: '622.00',
          }),
          expect.objectContaining({
            family: 'etf',
            totalValue: '480.00',
          }),
        ],
        totalValue: '1102.00',
      }),
      cashBalance: '622.00',
      feesTotal: '8.00',
      incomeTotal: '25.00',
      latestCashBalance: '622.00',
      latestPositionValue: '480.00',
      latestTotalValue: '1102.00',
      latestValuedAt: new Date('2026-03-01T00:00:00.000Z'),
      netCashContributions: '1000.00',
      unrealizedGainLossAmount: '80.00',
    });
  });

  it('uses current cash for the latest displayed valuation total', () => {
    const aggregate = calculatePortfolioAccountAnalyticsAggregate({
      account: createAccount({
        kind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
        name: 'Assurance-vie',
      }),
      estimatedAt: ESTIMATED_AT,
      positions: [createPosition()],
      taxLots: [],
      transactions: [
        createTransaction({
          amount: '500.00',
          executedAt: new Date('2026-06-06T00:00:00.000Z'),
          id: 'deposit-1',
          kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
        }),
        createTransaction({
          amount: '500.00',
          executedAt: new Date('2026-06-09T00:00:00.000Z'),
          id: 'buy-after-valuation',
          kind: PORTFOLIO_TRANSACTION_KINDS.buy,
          portfolioPositionId: 'position-1',
        }),
      ],
      valuationSnapshots: [
        createSnapshot({
          value: '1058.84',
          valuedAt: new Date('2026-06-06T00:00:00.000Z'),
        }),
      ],
    });

    expect(aggregate).toMatchObject({
      cashBalance: '0.00',
      latestCashBalance: '0.00',
      latestPositionValue: '1058.84',
      latestTotalValue: '1058.84',
    });
  });

  it('uses balance movement signs for single-balance savings aggregates', () => {
    const aggregate = calculatePortfolioAccountAnalyticsAggregate({
      account: createAccount({
        kind: PORTFOLIO_ACCOUNT_KINDS.livretA,
        name: 'Livret A',
      }),
      estimatedAt: ESTIMATED_AT,
      positions: [
        createPosition({ assetType: PORTFOLIO_POSITION_ASSET_TYPES.cash }),
      ],
      taxLots: [],
      transactions: [
        createTransaction({
          amount: '1175.43',
          id: 'opening-1',
          kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
          portfolioPositionId: 'position-1',
        }),
        createTransaction({
          amount: '1000.00',
          id: 'deposit-1',
          kind: PORTFOLIO_TRANSACTION_KINDS.buy,
          portfolioPositionId: 'position-1',
        }),
        createTransaction({
          amount: '500.00',
          id: 'withdrawal-1',
          kind: PORTFOLIO_TRANSACTION_KINDS.sell,
          portfolioPositionId: 'position-1',
        }),
        createTransaction({
          amount: '10.00',
          id: 'interest-1',
          kind: PORTFOLIO_TRANSACTION_KINDS.dividend,
          portfolioPositionId: 'position-1',
        }),
      ],
      valuationSnapshots: [],
    });

    expect(aggregate).toMatchObject({
      cashBalance: '1685.43',
      netCashContributions: '500.00',
    });
  });

  it('keeps opening positions neutral for investment account aggregates', () => {
    const aggregate = calculatePortfolioAccountAnalyticsAggregate({
      account: createAccount({
        kind: PORTFOLIO_ACCOUNT_KINDS.pea,
        name: 'PEA',
      }),
      estimatedAt: ESTIMATED_AT,
      positions: [
        createPosition({ assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf }),
      ],
      taxLots: [],
      transactions: [
        createTransaction({
          amount: '1175.43',
          id: 'opening-1',
          kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
          portfolioPositionId: 'position-1',
        }),
        createTransaction({
          amount: '675.43',
          id: 'deposit-1',
          kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
        }),
      ],
      valuationSnapshots: [],
    });

    expect(aggregate).toMatchObject({
      cashBalance: '675.43',
      netCashContributions: '675.43',
    });
  });

  it('materializes account annual performance with an explicit Modified Dietz method', () => {
    const aggregate = calculatePortfolioAccountAnalyticsAggregate({
      account: createAccount(),
      estimatedAt: new Date('2026-12-31T00:00:00.000Z'),
      positions: [createPosition()],
      taxLots: [],
      transactions: [],
      valuationSnapshots: [
        createSnapshot({
          value: '1000.00',
          valuedAt: new Date('2026-01-01T00:00:00.000Z'),
        }),
        createSnapshot({
          id: 'snapshot-end',
          value: '1100.00',
          valuedAt: new Date('2026-12-31T00:00:00.000Z'),
        }),
      ],
    });

    expect(aggregate.annualPerformance).toMatchObject({
      method: 'MODIFIED_DIETZ',
      rows: [
        {
          gainLossAmount: '100.00',
          method: 'MODIFIED_DIETZ',
          netCashContributionsAmount: '0.00',
          performanceNeutralizedFlowsAmount: '0.00',
          performanceRate: 0.1,
          status: 'complete',
          year: 2026,
        },
      ],
    });
  });

  it('tracks account fiscal summaries with neutral persistence naming', () => {
    const aggregate = calculatePortfolioAccountAnalyticsAggregate({
      account: createAccount({
        kind: PORTFOLIO_ACCOUNT_KINDS.livretA,
      }),
      estimatedAt: ESTIMATED_AT,
      positions: [
        createPosition({ assetType: PORTFOLIO_POSITION_ASSET_TYPES.cash }),
      ],
      taxLots: [],
      transactions: [
        createTransaction({
          amount: '1000.00',
          executedAt: new Date('2026-01-01T00:00:00.000Z'),
          id: 'deposit-1',
          kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
        }),
      ],
      valuationSnapshots: [
        createSnapshot({
          portfolioPositionId: 'position-1',
          value: '1000.00',
          valuedAt: new Date('2026-01-31T00:00:00.000Z'),
        }),
      ],
    });

    expect(aggregate.taxTrackingSummary).toMatchObject({
      accountEstimates: [
        {
          confidence: 'high',
          estimatedTaxCents: 0,
          status: 'exempt',
        },
      ],
      grossTotalValueCents: 100000,
    });
    expect(aggregate.unrealizedGainTaxTrackingSummary).toMatchObject({
      accountEstimates: [
        {
          estimatedTaxCents: 0,
          status: 'estimated',
        },
      ],
    });
  });

  it('calculates profile aggregates from account aggregates', () => {
    const firstAccount = calculatePortfolioAccountAnalyticsAggregate({
      account: createAccount({ id: 'account-1', name: 'PEA' }),
      estimatedAt: ESTIMATED_AT,
      positions: [createPosition({ id: 'position-1' })],
      taxLots: [],
      transactions: [
        createTransaction({
          amount: '1000.00',
          executedAt: new Date('2026-01-01T00:00:00.000Z'),
          id: 'deposit-1',
          kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
        }),
      ],
      valuationSnapshots: [
        createSnapshot({
          portfolioPositionId: 'position-1',
          value: '100.00',
          valuedAt: new Date('2026-02-01T00:00:00.000Z'),
        }),
      ],
    });
    const secondAccount = calculatePortfolioAccountAnalyticsAggregate({
      account: createAccount({ id: 'account-2', name: 'CTO' }),
      estimatedAt: ESTIMATED_AT,
      positions: [createPosition({ id: 'position-2' })],
      taxLots: [],
      transactions: [
        createTransaction({
          amount: '500.00',
          executedAt: new Date('2026-01-05T00:00:00.000Z'),
          id: 'deposit-2',
          kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
        }),
      ],
      valuationSnapshots: [
        createSnapshot({
          id: 'snapshot-2',
          portfolioPositionId: 'position-2',
          value: '200.00',
          valuedAt: new Date('2026-03-01T00:00:00.000Z'),
        }),
      ],
    });

    expect(
      calculatePortfolioProfileAnalyticsAggregate({
        accountAggregates: [firstAccount, secondAccount],
      }),
    ).toMatchObject({
      assetAllocation: expect.objectContaining({
        families: [
          expect.objectContaining({
            family: 'cash',
            totalValue: '1500.00',
          }),
          expect.objectContaining({
            family: 'etf',
            totalValue: '300.00',
          }),
        ],
        totalValue: '1800.00',
      }),
      cashBalance: '1500.00',
      latestCashBalance: '1500.00',
      latestPositionValue: '300.00',
      latestTotalValue: '1800.00',
      latestValuedAt: new Date('2026-03-01T00:00:00.000Z'),
      netCashContributions: '1500.00',
    });
  });

  it('builds a current wealth timeline from calculated account aggregates', () => {
    const account = createAccount();
    const aggregate = calculatePortfolioAccountAnalyticsAggregate({
      account,
      estimatedAt: ESTIMATED_AT,
      positions: [createPosition()],
      taxLots: [],
      transactions: [
        createTransaction({
          amount: '1000.00',
          executedAt: new Date('2026-01-01T00:00:00.000Z'),
          id: 'deposit-1',
          kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
        }),
      ],
      valuationSnapshots: [
        createSnapshot({
          value: '250.00',
          valuedAt: new Date('2026-02-01T00:00:00.000Z'),
        }),
      ],
    });

    expect(
      createPortfolioAggregateCurrentWealthTimeline([
        {
          account,
          aggregate,
        },
      ]),
    ).toMatchObject([
      {
        accounts: [
          {
            accountId: 'account-1',
            cashBalance: '1000.00',
            positionValueTotal: '250.00',
            totalValue: '1250.00',
          },
        ],
        totalValue: '1250.00',
      },
    ]);
  });

  it('materializes account realized gain/loss from sells', () => {
    expect(
      calculatePortfolioAccountAnalyticsAggregate({
        account: createAccount(),
        estimatedAt: ESTIMATED_AT,
        positions: [createPosition()],
        taxLots: [],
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
        valuationSnapshots: [],
      }),
    ).toMatchObject({
      realizedGainLossAmount: '300.00',
      realizedGainLossCostBasis: '400.00',
      realizedGainLossDirectFees: '5.00',
      realizedGainLossExcludedCount: 0,
      realizedGainLossSalesProceeds: '700.00',
      realizedGainLossTransactionCount: 1,
    });
  });

  it('materializes cash in lieu across cash, allocation, valuation and realized gain', () => {
    const actionDate = new Date('2026-02-01T00:00:00.000Z');
    const aggregate = calculatePortfolioAccountAnalyticsAggregate({
      account: createAccount(),
      corporateActions: [
        {
          cashInLieuAmount: '70.00',
          createdAt: actionDate,
          description: null,
          effectiveAt: actionDate,
          externalId: null,
          id: 'action-1',
          intradayOrder: 1,
          kind: 'REVERSE_SPLIT',
          portfolioAccountId: 'account-1',
          portfolioPositionId: 'position-1',
          positionLabel: 'ETF World',
          positionSymbol: 'CW8',
          ratioDenominator: 10,
          ratioNumerator: 1,
          resultingQuantity: '3.00000000',
          resultingQuantitySource: 'REPORTED',
          source: 'MANUAL',
          updatedAt: actionDate,
        },
      ],
      estimatedAt: ESTIMATED_AT,
      positions: [createPosition()],
      taxLots: [],
      transactions: [
        createTransaction({
          amount: '370.00',
          executedAt: new Date('2026-01-01T00:00:00.000Z'),
          id: 'opening-1',
          kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
          portfolioPositionId: 'position-1',
          quantity: '37.00000000',
          unitPrice: '10.00000000',
        }),
        createTransaction({
          amount: '70.00',
          corporateActionId: 'action-1',
          executedAt: actionDate,
          id: 'corporate-action-cash:action-1',
          intradayOrder: 1,
          kind: PORTFOLIO_TRANSACTION_KINDS.sell,
          portfolioPositionId: 'position-1',
          quantity: null,
          unitPrice: null,
        }),
      ],
      valuationSnapshots: [
        createSnapshot({
          value: '300.00',
          valuedAt: new Date('2026-03-01T00:00:00.000Z'),
        }),
      ],
    });

    expect(aggregate).toMatchObject({
      assetAllocation: {
        families: expect.arrayContaining([
          expect.objectContaining({ family: 'cash', totalValue: '70.00' }),
        ]),
        totalValue: '370.00',
      },
      cashBalance: '70.00',
      latestCashBalance: '70.00',
      latestPositionValue: '300.00',
      latestTotalValue: '370.00',
      netCashContributions: '0.00',
      realizedGainLossAmount: '0.00',
      realizedGainLossCostBasis: '70.00',
      realizedGainLossSalesProceeds: '70.00',
      unrealizedGainLossAmount: '0.00',
    });
    expect(
      calculatePortfolioProfileAnalyticsAggregate({
        accountAggregates: [aggregate],
      }),
    ).toMatchObject({
      cashBalance: '70.00',
      latestCashBalance: '70.00',
      latestPositionValue: '300.00',
      latestTotalValue: '370.00',
    });
  });

  it('aggregates profile realized gain/loss counters and nullable totals', () => {
    const completeAccount = calculatePortfolioAccountAnalyticsAggregate({
      account: createAccount({ id: 'account-1' }),
      estimatedAt: ESTIMATED_AT,
      positions: [createPosition({ id: 'position-1' })],
      taxLots: [],
      transactions: [
        createTransaction({
          amount: '1000.00',
          id: 'buy-1',
          kind: PORTFOLIO_TRANSACTION_KINDS.buy,
          portfolioPositionId: 'position-1',
          quantity: '10.00000000',
        }),
        createTransaction({
          amount: '700.00',
          executedAt: new Date('2026-02-01T00:00:00.000Z'),
          id: 'sell-1',
          kind: PORTFOLIO_TRANSACTION_KINDS.sell,
          portfolioPositionId: 'position-1',
          quantity: '4.00000000',
        }),
      ],
      valuationSnapshots: [],
    });
    const nonComputableAccount = calculatePortfolioAccountAnalyticsAggregate({
      account: createAccount({ id: 'account-2' }),
      estimatedAt: ESTIMATED_AT,
      positions: [createPosition({ id: 'position-2' })],
      taxLots: [],
      transactions: [
        createTransaction({
          amount: '700.00',
          executedAt: new Date('2026-02-01T00:00:00.000Z'),
          id: 'sell-2',
          kind: PORTFOLIO_TRANSACTION_KINDS.sell,
          portfolioPositionId: 'position-2',
          quantity: '4.00000000',
        }),
      ],
      valuationSnapshots: [],
    });

    expect(
      calculatePortfolioProfileAnalyticsAggregate({
        accountAggregates: [completeAccount, nonComputableAccount],
      }),
    ).toMatchObject({
      realizedGainLossAmount: '300.00',
      realizedGainLossCostBasis: '400.00',
      realizedGainLossDirectFees: '0.00',
      realizedGainLossExcludedCount: 1,
      realizedGainLossSalesProceeds: '700.00',
      realizedGainLossTransactionCount: 1,
    });
  });
});

function createAccount(
  overrides: Partial<PortfolioAccountSummary> = {},
): PortfolioAccountSummary {
  return {
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    currency: 'EUR',
    id: 'account-1',
    institution: null,
    isArchived: false,
    kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
    name: 'Compte titres',
    openedAt: new Date('2020-01-01T00:00:00.000Z'),
    perContributionDeductibility: null,
    perDeductedContributionShareBps: null,
    perAnnuityStartAge: null,
    perAnnuityType: null,
    taxExitMode: null,
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  };
}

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

function createTransaction(
  overrides: Partial<PortfolioTransactionSummary> = {},
): PortfolioTransactionSummary {
  return {
    amount: '1000.00',
    assetIsin: null,
    assetLabel: null,
    assetSymbol: null,
    assetType: null,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    currency: 'EUR',
    description: null,
    executedAt: new Date('2026-01-01T00:00:00.000Z'),
    feeAmount: null,
    id: 'transaction-1',
    kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
    portfolioPositionId: null,
    quantity: null,
    transactionGroupId: null,
    unitPrice: null,
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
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
