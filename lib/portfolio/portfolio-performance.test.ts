import { describe, expect, it } from '@jest/globals';

import { PORTFOLIO_TRANSACTION_KINDS } from '@/lib/constants/portfolio';
import {
  createPortfolioPositionSummary as createPosition,
  createPortfolioTransactionSummary as createTransaction,
  createPortfolioValuationSnapshotSummary as createSnapshot,
} from '@/tests/support/portfolio-builders';

import {
  calculatePortfolioAnnualPerformance,
  calculatePortfolioMaterializedAnnualPerformance,
  calculatePortfolioPositionAnnualPerformance,
  selectPortfolioAnnualPerformanceInput,
} from './portfolio-annual-performance';
import {
  calculatePortfolioEstimatedGainLoss,
  calculatePortfolioInvestmentValueTimeline,
} from './portfolio-performance';

describe('portfolio performance', () => {
  it('derives estimated gain from current value and net contributions', () => {
    expect(calculatePortfolioEstimatedGainLoss('12500.00', '10000.00')).toEqual(
      {
        amount: '2500.00',
        rate: 0.25,
      },
    );
  });

  it('derives estimated loss from current value and net contributions', () => {
    expect(calculatePortfolioEstimatedGainLoss('8500.00', '10000.00')).toEqual({
      amount: '-1500.00',
      rate: -0.15,
    });
  });

  it('omits the rate when net contributions are not positive', () => {
    expect(calculatePortfolioEstimatedGainLoss('500.00', '0.00')).toEqual({
      amount: '500.00',
      rate: null,
    });
  });

  it('returns no result when current value is unavailable', () => {
    expect(calculatePortfolioEstimatedGainLoss(null, '1000.00')).toBeNull();
  });

  it('builds invested capital and valued investments over time', () => {
    expect(
      calculatePortfolioInvestmentValueTimeline([
        {
          accountName: 'PEA',
          accountKind: 'PEA',
          positions: [createPosition({ id: 'position-1' })],
          transactions: [
            createTransaction({
              id: 'transaction-1',
              kind: PORTFOLIO_TRANSACTION_KINDS.buy,
              amount: '1000.00',
              portfolioPositionId: 'position-1',
              quantity: '10.00000000',
              executedAt: new Date('2025-01-05T00:00:00.000Z'),
            }),
            createTransaction({
              id: 'transaction-2',
              kind: PORTFOLIO_TRANSACTION_KINDS.buy,
              amount: '500.00',
              portfolioPositionId: 'position-1',
              quantity: '5.00000000',
              executedAt: new Date('2025-03-05T00:00:00.000Z'),
            }),
            createTransaction({
              id: 'transaction-3',
              kind: PORTFOLIO_TRANSACTION_KINDS.sell,
              amount: '400.00',
              portfolioPositionId: 'position-1',
              quantity: '4.00000000',
              executedAt: new Date('2025-04-05T00:00:00.000Z'),
            }),
          ],
          valuationSnapshots: [
            createSnapshot({
              id: 'snapshot-1',
              portfolioPositionId: 'position-1',
              value: '1100.00',
              valuedAt: new Date('2025-02-01T00:00:00.000Z'),
            }),
            createSnapshot({
              id: 'snapshot-2',
              portfolioPositionId: 'position-1',
              value: '1800.00',
              valuedAt: new Date('2025-03-31T00:00:00.000Z'),
            }),
            createSnapshot({
              id: 'snapshot-3',
              portfolioPositionId: 'position-1',
              value: '990.00',
              valuedAt: new Date('2025-04-30T00:00:00.000Z'),
            }),
          ],
        },
      ]),
    ).toEqual([
      {
        investedValue: '1100.00',
        totalValue: '990.00',
        valuedAt: new Date('2025-04-30T00:00:00.000Z'),
      },
      {
        investedValue: '1100.00',
        totalValue: '1320.00',
        valuedAt: new Date('2025-04-05T00:00:00.000Z'),
      },
      {
        investedValue: '1500.00',
        totalValue: '1800.00',
        valuedAt: new Date('2025-03-31T00:00:00.000Z'),
      },
      {
        investedValue: '1000.00',
        totalValue: '1100.00',
        valuedAt: new Date('2025-02-01T00:00:00.000Z'),
      },
    ]);
  });

  it('can limit investment timeline points before expensive per-day calculations', () => {
    const snapshots = [1, 2, 3, 4, 5].map((day) =>
      createSnapshot({
        id: `snapshot-${day}`,
        portfolioPositionId: 'position-1',
        value: `${1000 + day}.00`,
        valuedAt: new Date(`2025-01-0${day}T00:00:00.000Z`),
      }),
    );

    expect(
      calculatePortfolioInvestmentValueTimeline(
        [
          {
            accountName: 'PEA',
            accountKind: 'PEA',
            positions: [createPosition({ id: 'position-1' })],
            transactions: [
              createTransaction({
                id: 'transaction-1',
                kind: PORTFOLIO_TRANSACTION_KINDS.buy,
                amount: '1000.00',
                portfolioPositionId: 'position-1',
                quantity: '10.00000000',
                executedAt: new Date('2025-01-01T00:00:00.000Z'),
              }),
            ],
            valuationSnapshots: snapshots,
          },
        ],
        { maxTimelinePoints: 3 },
      ).map((point) => point.valuedAt.toISOString().slice(0, 10)),
    ).toEqual(['2025-01-05', '2025-01-03', '2025-01-01']);
  });

  it('excludes bank savings, cash positions, and unmeasurable cost basis from investment timeline', () => {
    expect(
      calculatePortfolioInvestmentValueTimeline([
        {
          accountName: 'Livret A',
          accountKind: 'LIVRET_A',
          positions: [createPosition({ id: 'bank', assetType: 'CASH' })],
          transactions: [
            createTransaction({
              id: 'transaction-bank',
              kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
              amount: '1000.00',
              portfolioPositionId: 'bank',
              executedAt: new Date('2025-01-01T00:00:00.000Z'),
            }),
          ],
          valuationSnapshots: [
            createSnapshot({
              id: 'snapshot-bank',
              portfolioPositionId: 'bank',
              positionAssetType: 'CASH',
              value: '1000.00',
            }),
          ],
        },
        {
          accountName: 'PEA',
          accountKind: 'PEA',
          positions: [
            createPosition({ id: 'cash', assetType: 'CASH' }),
            createPosition({ id: 'unmeasurable' }),
          ],
          transactions: [
            createTransaction({
              id: 'transaction-unmeasurable',
              kind: PORTFOLIO_TRANSACTION_KINDS.buy,
              amount: '1000.00',
              portfolioPositionId: 'unmeasurable',
              quantity: null,
            }),
          ],
          valuationSnapshots: [
            createSnapshot({
              id: 'snapshot-cash',
              portfolioPositionId: 'cash',
              positionAssetType: 'CASH',
              value: '500.00',
            }),
            createSnapshot({
              id: 'snapshot-unmeasurable',
              portfolioPositionId: 'unmeasurable',
              value: '1200.00',
            }),
          ],
        },
      ]),
    ).toEqual([]);
  });

  it('calculates annual performance without cash flows', () => {
    const [row] = calculatePortfolioAnnualPerformance(
      [
        createTimelinePoint('2025-01-01', '10000.00'),
        createTimelinePoint('2025-12-31', '10820.00'),
      ],
      [],
      { asOf: new Date('2026-05-16T00:00:00.000Z') },
    );

    expect(toAnnualRowSnapshot(row)).toEqual({
      gainLossAmount: '820.00',
      label: '2025',
      netCashContributionsAmount: '0.00',
      performanceNeutralizedFlowsAmount: '0.00',
      performanceRate: 0.082,
      status: 'complete',
      usesCarriedEndValue: false,
      usesCarriedStartValue: false,
      year: 2025,
    });
  });

  it('estimates annual performance with a weighted deposit', () => {
    const [row] = calculatePortfolioAnnualPerformance(
      [
        createTimelinePoint('2025-01-01', '10000.00'),
        createTimelinePoint('2025-06-30', '11600.00'),
        createTimelinePoint('2025-12-31', '12760.00'),
      ],
      [
        createTransaction({
          amount: '1000.00',
          executedAt: new Date('2025-06-30T00:00:00.000Z'),
          id: 'deposit',
          kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
          portfolioPositionId: null,
        }),
      ],
      { asOf: new Date('2026-05-16T00:00:00.000Z') },
    );

    expect(toAnnualRowSnapshot(row)).toEqual({
      gainLossAmount: '1760.00',
      label: '2025',
      netCashContributionsAmount: '1000.00',
      performanceNeutralizedFlowsAmount: '1000.00',
      performanceRate: 0.1675,
      status: 'complete',
      usesCarriedEndValue: false,
      usesCarriedStartValue: false,
      year: 2025,
    });
  });

  it('estimates annual performance with a weighted withdrawal', () => {
    const [row] = calculatePortfolioAnnualPerformance(
      [
        createTimelinePoint('2025-01-01', '10000.00'),
        createTimelinePoint('2025-06-30', '9400.00'),
        createTimelinePoint('2025-12-31', '9870.00'),
      ],
      [
        createTransaction({
          amount: '1000.00',
          executedAt: new Date('2025-06-30T00:00:00.000Z'),
          id: 'withdrawal',
          kind: PORTFOLIO_TRANSACTION_KINDS.cashWithdrawal,
          portfolioPositionId: null,
        }),
      ],
      { asOf: new Date('2026-05-16T00:00:00.000Z') },
    );

    expect(toAnnualRowSnapshot(row)).toEqual({
      gainLossAmount: '870.00',
      label: '2025',
      netCashContributionsAmount: '-1000.00',
      performanceNeutralizedFlowsAmount: '-1000.00',
      performanceRate: 0.0916,
      status: 'complete',
      usesCarriedEndValue: false,
      usesCarriedStartValue: false,
      year: 2025,
    });
  });

  it('aggregates multiple annual deposits and withdrawals', () => {
    const [row] = calculatePortfolioAnnualPerformance(
      [
        createTimelinePoint('2025-01-01', '10000.00'),
        createTimelinePoint('2025-03-31', '11200.00'),
        createTimelinePoint('2025-09-30', '11100.00'),
        createTimelinePoint('2025-12-31', '11655.00'),
      ],
      [
        createTransaction({
          amount: '1000.00',
          executedAt: new Date('2025-03-31T00:00:00.000Z'),
          id: 'deposit',
          kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
          portfolioPositionId: null,
        }),
        createTransaction({
          amount: '500.00',
          executedAt: new Date('2025-09-30T00:00:00.000Z'),
          id: 'withdrawal',
          kind: PORTFOLIO_TRANSACTION_KINDS.cashWithdrawal,
          portfolioPositionId: null,
        }),
      ],
      { asOf: new Date('2026-05-16T00:00:00.000Z') },
    );

    expect(toAnnualRowSnapshot(row)).toEqual({
      gainLossAmount: '1155.00',
      label: '2025',
      netCashContributionsAmount: '500.00',
      performanceNeutralizedFlowsAmount: '500.00',
      performanceRate: 0.1087,
      status: 'complete',
      usesCarriedEndValue: false,
      usesCarriedStartValue: false,
      year: 2025,
    });
  });

  it('selects compact annual performance inputs without changing annual results', () => {
    const timeline = [
      createTimelinePoint('2025-01-01', '10000.00'),
      createTimelinePoint('2025-03-31', '11200.00'),
      createTimelinePoint('2025-06-30', '11600.00'),
      createTimelinePoint('2025-09-30', '11100.00'),
      createTimelinePoint('2025-12-31', '11655.00'),
    ];
    const transactions = [
      createTransaction({
        amount: '1000.00',
        executedAt: new Date('2025-03-31T00:00:00.000Z'),
        id: 'deposit',
        kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
        portfolioPositionId: null,
      }),
      createTransaction({
        amount: '500.00',
        executedAt: new Date('2025-09-30T00:00:00.000Z'),
        id: 'withdrawal',
        kind: PORTFOLIO_TRANSACTION_KINDS.cashWithdrawal,
        portfolioPositionId: null,
      }),
      createTransaction({
        amount: '300.00',
        executedAt: new Date('2025-10-15T00:00:00.000Z'),
        id: 'buy',
        kind: PORTFOLIO_TRANSACTION_KINDS.buy,
        portfolioPositionId: 'position-a',
      }),
    ];
    const options = { asOf: new Date('2026-05-16T00:00:00.000Z') };
    const annualInput = selectPortfolioAnnualPerformanceInput(
      timeline,
      transactions,
      options,
    );

    expect(
      annualInput.timeline.map((point) => point.valuedAt.toISOString()),
    ).toEqual(['2025-01-01T00:00:00.000Z', '2025-12-31T00:00:00.000Z']);
    expect(
      annualInput.transactions.map((transaction) => transaction.kind),
    ).toEqual([
      PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
      PORTFOLIO_TRANSACTION_KINDS.cashWithdrawal,
    ]);
    expect(
      calculatePortfolioAnnualPerformance(
        annualInput.timeline,
        annualInput.transactions,
        options,
      ).map(toAnnualRowSnapshot),
    ).toEqual(
      calculatePortfolioAnnualPerformance(timeline, transactions, options).map(
        toAnnualRowSnapshot,
      ),
    );
  });

  it('carries the latest value before January first as the annual start value', () => {
    const [row] = calculatePortfolioAnnualPerformance(
      [
        createTimelinePoint('2024-12-15', '1000.00'),
        createTimelinePoint('2025-12-31', '1100.00'),
      ],
      [],
      { asOf: new Date('2026-05-16T00:00:00.000Z') },
    );

    expect(toAnnualRowSnapshot(row)).toEqual({
      gainLossAmount: '100.00',
      label: '2025',
      netCashContributionsAmount: '0.00',
      performanceNeutralizedFlowsAmount: '0.00',
      performanceRate: 0.1,
      status: 'complete',
      usesCarriedEndValue: false,
      usesCarriedStartValue: true,
      year: 2025,
    });
  });

  it('uses the latest available value for the current year', () => {
    const [row] = calculatePortfolioAnnualPerformance(
      [
        createTimelinePoint('2026-01-01', '1000.00'),
        createTimelinePoint('2026-05-01', '1034.00'),
      ],
      [],
      { asOf: new Date('2026-05-16T00:00:00.000Z') },
    );

    expect(toAnnualRowSnapshot(row)).toEqual({
      gainLossAmount: '34.00',
      label: '2026 en cours',
      netCashContributionsAmount: '0.00',
      performanceNeutralizedFlowsAmount: '0.00',
      performanceRate: 0.034,
      status: 'complete',
      usesCarriedEndValue: true,
      usesCarriedStartValue: false,
      year: 2026,
    });
  });

  it('marks gain/loss and performance unavailable when the January first value is missing', () => {
    const [row] = calculatePortfolioAnnualPerformance(
      [createTimelinePoint('2025-03-01', '1000.00')],
      [],
      { asOf: new Date('2026-05-16T00:00:00.000Z') },
    );

    expect(toAnnualRowSnapshot(row)).toEqual({
      gainLossAmount: null,
      label: '2025',
      netCashContributionsAmount: '0.00',
      performanceNeutralizedFlowsAmount: '0.00',
      performanceRate: null,
      status: 'missing_start_value',
      usesCarriedEndValue: true,
      usesCarriedStartValue: false,
      year: 2025,
    });
  });

  it('keeps gain/loss calculable when the January first value is zero', () => {
    const [row] = calculatePortfolioAnnualPerformance(
      [
        createTimelinePoint('2025-01-01', '0.00'),
        createTimelinePoint('2025-12-31', '10800.00'),
      ],
      [
        createTransaction({
          amount: '10000.00',
          executedAt: new Date('2025-06-30T00:00:00.000Z'),
          id: 'deposit',
          kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
          portfolioPositionId: null,
        }),
      ],
      { asOf: new Date('2026-05-16T00:00:00.000Z') },
    );

    expect(toAnnualRowSnapshot(row)).toEqual({
      gainLossAmount: '800.00',
      label: '2025',
      netCashContributionsAmount: '10000.00',
      performanceNeutralizedFlowsAmount: '10000.00',
      performanceRate: 0.1583,
      status: 'complete',
      usesCarriedEndValue: false,
      usesCarriedStartValue: false,
      year: 2025,
    });
  });

  it('estimates performance even when a cash-flow date has no valuation', () => {
    const [row] = calculatePortfolioAnnualPerformance(
      [
        createTimelinePoint('2025-01-01', '10000.00'),
        createTimelinePoint('2025-12-31', '10800.00'),
      ],
      [
        createTransaction({
          amount: '1000.00',
          executedAt: new Date('2025-06-30T00:00:00.000Z'),
          id: 'deposit',
          kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
          portfolioPositionId: null,
        }),
      ],
      { asOf: new Date('2026-05-16T00:00:00.000Z') },
    );

    expect(toAnnualRowSnapshot(row)).toEqual({
      gainLossAmount: '-200.00',
      label: '2025',
      netCashContributionsAmount: '1000.00',
      performanceNeutralizedFlowsAmount: '1000.00',
      performanceRate: -0.019,
      status: 'complete',
      usesCarriedEndValue: false,
      usesCarriedStartValue: false,
      year: 2025,
    });
  });

  it('nets same-day opposite dashboard cash flows without treating them as performance', () => {
    const [row] = calculatePortfolioAnnualPerformance(
      [
        createTimelinePoint('2025-01-01', '10000.00'),
        createTimelinePoint('2025-07-01', '10000.00'),
        createTimelinePoint('2025-12-31', '10500.00'),
      ],
      [
        createTransaction({
          amount: '2000.00',
          executedAt: new Date('2025-07-01T00:00:00.000Z'),
          id: 'withdrawal',
          kind: PORTFOLIO_TRANSACTION_KINDS.cashWithdrawal,
          portfolioPositionId: null,
        }),
        createTransaction({
          amount: '2000.00',
          executedAt: new Date('2025-07-01T00:00:00.000Z'),
          id: 'deposit',
          kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
          portfolioPositionId: null,
        }),
      ],
      {
        asOf: new Date('2026-05-16T00:00:00.000Z'),
        scope: 'portfolio',
      },
    );

    expect(toAnnualRowSnapshot(row)).toEqual({
      gainLossAmount: '500.00',
      label: '2025',
      netCashContributionsAmount: '0.00',
      performanceNeutralizedFlowsAmount: '0.00',
      performanceRate: 0.05,
      status: 'complete',
      usesCarriedEndValue: false,
      usesCarriedStartValue: false,
      year: 2025,
    });
  });

  it('neutralizes position openings as portfolio-level external capital', () => {
    const timeline = [
      createTimelinePoint('2025-01-01', '10000.00'),
      createTimelinePoint('2025-12-31', '15000.00'),
    ];
    const transactions = [
      createTransaction({
        amount: '4000.00',
        executedAt: new Date('2025-03-31T00:00:00.000Z'),
        id: 'opening',
        kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
        portfolioPositionId: 'position-a',
      }),
    ];
    const options = {
      asOf: new Date('2026-05-16T00:00:00.000Z'),
      scope: 'portfolio' as const,
    };
    const annualInput = selectPortfolioAnnualPerformanceInput(
      timeline,
      transactions,
      options,
    );
    const [row] = calculatePortfolioAnnualPerformance(
      annualInput.timeline,
      annualInput.transactions,
      options,
    );

    expect(
      annualInput.transactions.map((transaction) => transaction.kind),
    ).toEqual([PORTFOLIO_TRANSACTION_KINDS.positionOpening]);
    expect(toAnnualRowSnapshot(row)).toEqual({
      gainLossAmount: '1000.00',
      label: '2025',
      netCashContributionsAmount: '0.00',
      performanceNeutralizedFlowsAmount: '4000.00',
      performanceRate: 0.0768,
      status: 'complete',
      usesCarriedEndValue: false,
      usesCarriedStartValue: false,
      year: 2025,
    });
  });

  it('materializes separate neutralized flows and net cash contributions', () => {
    expect(
      calculatePortfolioMaterializedAnnualPerformance(
        [
          createTimelinePoint('2025-01-01', '10000.00'),
          createTimelinePoint('2025-12-31', '15000.00'),
        ],
        [
          createTransaction({
            amount: '4000.00',
            executedAt: new Date('2025-03-31T00:00:00.000Z'),
            id: 'opening',
            kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
            portfolioPositionId: 'position-a',
          }),
        ],
        {
          asOf: new Date('2026-05-16T00:00:00.000Z'),
          scope: 'portfolio',
        },
      ).rows[0],
    ).toMatchObject({
      gainLossAmount: '1000.00',
      netCashContributionsAmount: '0.00',
      performanceNeutralizedFlowsAmount: '4000.00',
      year: 2025,
    });
  });

  it('keeps position openings out of account-level annual cash flows', () => {
    const [row] = calculatePortfolioAnnualPerformance(
      [
        createTimelinePoint('2025-01-01', '10000.00'),
        createTimelinePoint('2025-12-31', '15000.00'),
      ],
      [
        createTransaction({
          amount: '4000.00',
          executedAt: new Date('2025-03-31T00:00:00.000Z'),
          id: 'opening',
          kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
          portfolioPositionId: 'position-a',
        }),
      ],
      {
        asOf: new Date('2026-05-16T00:00:00.000Z'),
        scope: 'account',
      },
    );

    expect(toAnnualRowSnapshot(row)).toEqual({
      gainLossAmount: '5000.00',
      label: '2025',
      netCashContributionsAmount: '0.00',
      performanceNeutralizedFlowsAmount: '0.00',
      performanceRate: 0.5,
      status: 'complete',
      usesCarriedEndValue: false,
      usesCarriedStartValue: false,
      year: 2025,
    });
  });

  it('calculates annual performance for one position from position flows', () => {
    const [row] = calculatePortfolioPositionAnnualPerformance(
      'position-a',
      [
        createSnapshot({
          id: 'position-a-start',
          portfolioPositionId: 'position-a',
          value: '10000.00',
          valuedAt: new Date('2025-01-01T00:00:00.000Z'),
        }),
        createSnapshot({
          id: 'position-a-end',
          portfolioPositionId: 'position-a',
          value: '12760.00',
          valuedAt: new Date('2025-12-31T00:00:00.000Z'),
        }),
      ],
      [
        createTransaction({
          amount: '1000.00',
          executedAt: new Date('2025-06-30T00:00:00.000Z'),
          id: 'position-a-buy',
          kind: PORTFOLIO_TRANSACTION_KINDS.buy,
          portfolioPositionId: 'position-a',
        }),
      ],
      { asOf: new Date('2026-05-16T00:00:00.000Z') },
    );

    expect(toAnnualRowSnapshot(row)).toEqual({
      gainLossAmount: '1760.00',
      label: '2025',
      netCashContributionsAmount: '0.00',
      performanceNeutralizedFlowsAmount: '1000.00',
      performanceRate: 0.1675,
      status: 'complete',
      usesCarriedEndValue: false,
      usesCarriedStartValue: false,
      year: 2025,
    });
  });

  it('isolates annual performance flows by position', () => {
    const [row] = calculatePortfolioPositionAnnualPerformance(
      'position-a',
      [
        createSnapshot({
          id: 'position-a-start',
          portfolioPositionId: 'position-a',
          value: '10000.00',
          valuedAt: new Date('2025-01-01T00:00:00.000Z'),
        }),
        createSnapshot({
          id: 'position-a-end',
          portfolioPositionId: 'position-a',
          value: '10500.00',
          valuedAt: new Date('2025-12-31T00:00:00.000Z'),
        }),
        createSnapshot({
          id: 'position-b-end',
          portfolioPositionId: 'position-b',
          value: '6000.00',
          valuedAt: new Date('2025-12-31T00:00:00.000Z'),
        }),
      ],
      [
        createTransaction({
          amount: '2000.00',
          executedAt: new Date('2025-06-30T00:00:00.000Z'),
          id: 'position-b-buy',
          kind: PORTFOLIO_TRANSACTION_KINDS.buy,
          portfolioPositionId: 'position-b',
        }),
        createTransaction({
          amount: '500.00',
          executedAt: new Date('2025-09-30T00:00:00.000Z'),
          id: 'position-a-sell',
          kind: PORTFOLIO_TRANSACTION_KINDS.sell,
          portfolioPositionId: 'position-a',
        }),
      ],
      { asOf: new Date('2026-05-16T00:00:00.000Z') },
    );

    expect(toAnnualRowSnapshot(row)).toEqual({
      gainLossAmount: '1000.00',
      label: '2025',
      netCashContributionsAmount: '0.00',
      performanceNeutralizedFlowsAmount: '-500.00',
      performanceRate: 0.1013,
      status: 'complete',
      usesCarriedEndValue: false,
      usesCarriedStartValue: false,
      year: 2025,
    });
  });
});

function createTimelinePoint(valuedAt: string, totalValue: string) {
  return {
    totalValue,
    valuedAt: new Date(`${valuedAt}T00:00:00.000Z`),
  };
}

function toAnnualRowSnapshot(
  row:
    | ReturnType<typeof calculatePortfolioAnnualPerformance>[number]
    | undefined,
) {
  if (!row) {
    return null;
  }

  return {
    gainLossAmount: row.gainLossAmount?.toFixed(2) ?? null,
    label: row.label,
    netCashContributionsAmount: row.netCashContributionsAmount.toFixed(2),
    performanceNeutralizedFlowsAmount:
      row.performanceNeutralizedFlowsAmount.toFixed(2),
    performanceRate:
      row.performanceRate === null
        ? null
        : Number(row.performanceRate.toFixed(4)),
    status: row.status,
    usesCarriedEndValue: row.usesCarriedEndValue,
    usesCarriedStartValue: row.usesCarriedStartValue,
    year: row.year,
  };
}
