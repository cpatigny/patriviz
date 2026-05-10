import { describe, expect, it } from '@jest/globals';

import { PORTFOLIO_TRANSACTION_KINDS } from '@/lib/constants/portfolio';
import type {
  PortfolioPositionSummary,
  PortfolioTransactionSummary,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';

import {
  calculatePortfolioEstimatedGainLoss,
  calculatePortfolioInvestmentValueTimeline,
  calculatePortfolioUnrealizedGainLoss,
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

  it('derives unrealized gain for quantity-tracked positions after a partial sell', () => {
    expect(
      calculatePortfolioUnrealizedGainLoss([
        {
          accountName: 'Compte PEA',
          accountKind: 'PEA',
          positions: [createPosition({ id: 'position-1' })],
          transactions: [
            createTransaction({
              id: 'transaction-1',
              kind: PORTFOLIO_TRANSACTION_KINDS.buy,
              amount: '1005.00',
              feeAmount: '5.00',
              portfolioPositionId: 'position-1',
              quantity: '10.00000000',
            }),
            createTransaction({
              id: 'transaction-2',
              kind: PORTFOLIO_TRANSACTION_KINDS.sell,
              amount: '300.00',
              portfolioPositionId: 'position-1',
              quantity: '3.00000000',
            }),
          ],
          valuationSnapshots: [
            createSnapshot({
              id: 'snapshot-1',
              portfolioPositionId: 'position-1',
              value: '840.00',
            }),
          ],
        },
      ]),
    ).toEqual({
      amount: '136.50',
      costBasisTotal: '703.50',
      currentValueTotal: '840.00',
      excludedCashAccountNames: [],
      excludedCashValueTotal: '0.00',
      excludedUnmeasurablePositions: [],
      excludedUnmeasurablePositionsCount: 0,
      excludedUnmeasurableValueTotal: '0.00',
      rate: 13650 / 70350,
    });
  });

  it('derives unrealized loss for amount-tracked assurance-vie positions', () => {
    expect(
      calculatePortfolioUnrealizedGainLoss([
        {
          accountKind: 'LIFE_INSURANCE',
          positions: [createPosition({ id: 'position-1' })],
          transactions: [
            createTransaction({
              id: 'transaction-1',
              kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
              amount: '1000.00',
              portfolioPositionId: 'position-1',
            }),
            createTransaction({
              id: 'transaction-2',
              kind: PORTFOLIO_TRANSACTION_KINDS.buy,
              amount: '250.00',
              portfolioPositionId: 'position-1',
            }),
            createTransaction({
              id: 'transaction-3',
              kind: PORTFOLIO_TRANSACTION_KINDS.sell,
              amount: '100.00',
              portfolioPositionId: 'position-1',
            }),
          ],
          valuationSnapshots: [
            createSnapshot({
              id: 'snapshot-1',
              portfolioPositionId: 'position-1',
              value: '1100.00',
            }),
          ],
        },
      ]),
    ).toEqual({
      amount: '-50.00',
      costBasisTotal: '1150.00',
      currentValueTotal: '1100.00',
      excludedCashAccountNames: [],
      excludedCashValueTotal: '0.00',
      excludedUnmeasurablePositions: [],
      excludedUnmeasurablePositionsCount: 0,
      excludedUnmeasurableValueTotal: '0.00',
      rate: -5000 / 115000,
    });
  });

  it('includes assurance-vie arbitrage movements in amount-tracked cost basis', () => {
    expect(
      calculatePortfolioUnrealizedGainLoss([
        {
          accountKind: 'LIFE_INSURANCE',
          positions: [
            createPosition({ id: 'source-position' }),
            createPosition({ id: 'target-position' }),
          ],
          transactions: [
            createTransaction({
              id: 'opening-1',
              kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
              amount: '2000.00',
              portfolioPositionId: 'source-position',
            }),
            createTransaction({
              id: 'out-1',
              kind: PORTFOLIO_TRANSACTION_KINDS.arbitrageOut,
              amount: '700.00',
              portfolioPositionId: 'source-position',
            }),
            createTransaction({
              id: 'in-1',
              kind: PORTFOLIO_TRANSACTION_KINDS.arbitrageIn,
              amount: '700.00',
              portfolioPositionId: 'target-position',
            }),
          ],
          valuationSnapshots: [
            createSnapshot({
              id: 'snapshot-1',
              portfolioPositionId: 'source-position',
              value: '1350.00',
            }),
            createSnapshot({
              id: 'snapshot-2',
              portfolioPositionId: 'target-position',
              value: '760.00',
            }),
          ],
        },
      ]),
    ).toEqual({
      amount: '110.00',
      costBasisTotal: '2000.00',
      currentValueTotal: '2110.00',
      excludedCashAccountNames: [],
      excludedCashValueTotal: '0.00',
      excludedUnmeasurablePositions: [],
      excludedUnmeasurablePositionsCount: 0,
      excludedUnmeasurableValueTotal: '0.00',
      rate: 11000 / 200000,
    });
  });

  it('ignores sold-out and unvalued positions for unrealized gain/loss', () => {
    expect(
      calculatePortfolioUnrealizedGainLoss([
        {
          accountName: 'Compte PEA',
          accountKind: 'PEA',
          positions: [
            createPosition({ id: 'sold-position' }),
            createPosition({ id: 'unvalued-position' }),
          ],
          transactions: [
            createTransaction({
              id: 'transaction-1',
              kind: PORTFOLIO_TRANSACTION_KINDS.buy,
              amount: '1000.00',
              portfolioPositionId: 'sold-position',
              quantity: '10.00000000',
            }),
            createTransaction({
              id: 'transaction-2',
              kind: PORTFOLIO_TRANSACTION_KINDS.sell,
              amount: '1200.00',
              portfolioPositionId: 'sold-position',
              quantity: '10.00000000',
            }),
            createTransaction({
              id: 'transaction-3',
              kind: PORTFOLIO_TRANSACTION_KINDS.buy,
              amount: '500.00',
              portfolioPositionId: 'unvalued-position',
              quantity: '5.00000000',
            }),
          ],
          valuationSnapshots: [
            createSnapshot({
              id: 'snapshot-1',
              portfolioPositionId: 'sold-position',
              value: '0.00',
            }),
          ],
        },
      ]),
    ).toBeNull();
  });

  it('reports quantity-tracked positions with missing acquisition quantities as excluded', () => {
    expect(
      calculatePortfolioUnrealizedGainLoss([
        {
          accountKind: 'PEA',
          positions: [createPosition({ id: 'position-1' })],
          transactions: [
            createTransaction({
              id: 'transaction-1',
              kind: PORTFOLIO_TRANSACTION_KINDS.buy,
              amount: '3400.00',
              portfolioPositionId: 'position-1',
              quantity: null,
            }),
          ],
          valuationSnapshots: [
            createSnapshot({
              id: 'snapshot-1',
              portfolioPositionId: 'position-1',
              value: '4100.00',
            }),
          ],
        },
      ]),
    ).toEqual({
      amount: null,
      costBasisTotal: '0.00',
      currentValueTotal: '0.00',
      excludedCashAccountNames: [],
      excludedCashValueTotal: '0.00',
      excludedUnmeasurablePositions: [
        {
          accountName: 'Compte',
          positionLabel: 'position-1',
        },
      ],
      excludedUnmeasurablePositionsCount: 1,
      excludedUnmeasurableValueTotal: '4100.00',
      rate: null,
    });
  });

  it('keeps measurable quantity-tracked positions when another position is incomplete', () => {
    expect(
      calculatePortfolioUnrealizedGainLoss([
        {
          accountKind: 'PEA',
          positions: [
            createPosition({ id: 'measurable-position' }),
            createPosition({ id: 'incomplete-position' }),
          ],
          transactions: [
            createTransaction({
              id: 'transaction-1',
              kind: PORTFOLIO_TRANSACTION_KINDS.buy,
              amount: '1000.00',
              portfolioPositionId: 'measurable-position',
              quantity: '10.00000000',
            }),
            createTransaction({
              id: 'transaction-2',
              kind: PORTFOLIO_TRANSACTION_KINDS.buy,
              amount: '3400.00',
              portfolioPositionId: 'incomplete-position',
              quantity: null,
            }),
          ],
          valuationSnapshots: [
            createSnapshot({
              id: 'snapshot-1',
              portfolioPositionId: 'measurable-position',
              value: '1200.00',
            }),
            createSnapshot({
              id: 'snapshot-2',
              portfolioPositionId: 'incomplete-position',
              value: '4100.00',
            }),
          ],
        },
      ]),
    ).toEqual({
      amount: '200.00',
      costBasisTotal: '1000.00',
      currentValueTotal: '1200.00',
      excludedCashAccountNames: [],
      excludedCashValueTotal: '0.00',
      excludedUnmeasurablePositions: [
        {
          accountName: 'Compte',
          positionLabel: 'incomplete-position',
        },
      ],
      excludedUnmeasurablePositionsCount: 1,
      excludedUnmeasurableValueTotal: '4100.00',
      rate: 0.2,
    });
  });

  it('reports quantity-tracked positions with missing sell quantities as excluded', () => {
    expect(
      calculatePortfolioUnrealizedGainLoss([
        {
          accountKind: 'PEA',
          positions: [createPosition({ id: 'position-1' })],
          transactions: [
            createTransaction({
              id: 'transaction-1',
              kind: PORTFOLIO_TRANSACTION_KINDS.buy,
              amount: '1000.00',
              portfolioPositionId: 'position-1',
              quantity: '10.00000000',
            }),
            createTransaction({
              id: 'transaction-2',
              kind: PORTFOLIO_TRANSACTION_KINDS.sell,
              amount: '400.00',
              portfolioPositionId: 'position-1',
              quantity: null,
            }),
          ],
          valuationSnapshots: [
            createSnapshot({
              id: 'snapshot-1',
              portfolioPositionId: 'position-1',
              value: '800.00',
            }),
          ],
        },
      ]),
    ).toEqual({
      amount: null,
      costBasisTotal: '0.00',
      currentValueTotal: '0.00',
      excludedCashAccountNames: [],
      excludedCashValueTotal: '0.00',
      excludedUnmeasurablePositions: [
        {
          accountName: 'Compte',
          positionLabel: 'position-1',
        },
      ],
      excludedUnmeasurablePositionsCount: 1,
      excludedUnmeasurableValueTotal: '800.00',
      rate: null,
    });
  });

  it('reports quantity-tracked opening positions without a known cost basis as excluded', () => {
    expect(
      calculatePortfolioUnrealizedGainLoss([
        {
          accountKind: 'PEA',
          positions: [createPosition({ id: 'position-1' })],
          transactions: [
            createTransaction({
              id: 'transaction-1',
              kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
              amount: '0.00',
              portfolioPositionId: 'position-1',
              quantity: '10.00000000',
            }),
          ],
          valuationSnapshots: [
            createSnapshot({
              id: 'snapshot-1',
              portfolioPositionId: 'position-1',
              value: '1200.00',
            }),
          ],
        },
      ]),
    ).toEqual({
      amount: null,
      costBasisTotal: '0.00',
      currentValueTotal: '0.00',
      excludedCashAccountNames: [],
      excludedCashValueTotal: '0.00',
      excludedUnmeasurablePositions: [
        {
          accountName: 'Compte',
          positionLabel: 'position-1',
        },
      ],
      excludedUnmeasurablePositionsCount: 1,
      excludedUnmeasurableValueTotal: '1200.00',
      rate: null,
    });
  });

  it('handles multiple buys at different costs followed by a partial sell', () => {
    expect(
      calculatePortfolioUnrealizedGainLoss([
        {
          accountKind: 'BROKERAGE',
          positions: [createPosition({ id: 'position-1' })],
          transactions: [
            createTransaction({
              id: 'transaction-1',
              kind: PORTFOLIO_TRANSACTION_KINDS.buy,
              amount: '1000.00',
              portfolioPositionId: 'position-1',
              quantity: '10.00000000',
            }),
            createTransaction({
              id: 'transaction-2',
              kind: PORTFOLIO_TRANSACTION_KINDS.buy,
              amount: '660.00',
              portfolioPositionId: 'position-1',
              quantity: '5.00000000',
            }),
            createTransaction({
              id: 'transaction-3',
              kind: PORTFOLIO_TRANSACTION_KINDS.sell,
              amount: '500.00',
              portfolioPositionId: 'position-1',
              quantity: '4.00000000',
            }),
          ],
          valuationSnapshots: [
            createSnapshot({
              id: 'snapshot-1',
              portfolioPositionId: 'position-1',
              value: '1400.00',
            }),
          ],
        },
      ]),
    ).toEqual({
      amount: '182.66',
      costBasisTotal: '1217.34',
      currentValueTotal: '1400.00',
      excludedCashAccountNames: [],
      excludedCashValueTotal: '0.00',
      excludedUnmeasurablePositions: [],
      excludedUnmeasurablePositionsCount: 0,
      excludedUnmeasurableValueTotal: '0.00',
      rate: 18266 / 121734,
    });
  });

  it('treats a sell greater than the held quantity as a sold-out position', () => {
    expect(
      calculatePortfolioUnrealizedGainLoss([
        {
          accountKind: 'PEA',
          positions: [createPosition({ id: 'position-1' })],
          transactions: [
            createTransaction({
              id: 'transaction-1',
              kind: PORTFOLIO_TRANSACTION_KINDS.buy,
              amount: '1000.00',
              portfolioPositionId: 'position-1',
              quantity: '10.00000000',
            }),
            createTransaction({
              id: 'transaction-2',
              kind: PORTFOLIO_TRANSACTION_KINDS.sell,
              amount: '1500.00',
              portfolioPositionId: 'position-1',
              quantity: '12.00000000',
            }),
          ],
          valuationSnapshots: [
            createSnapshot({
              id: 'snapshot-1',
              portfolioPositionId: 'position-1',
              value: '0.00',
            }),
          ],
        },
      ]),
    ).toBeNull();
  });

  it('uses the latest valuation snapshot when snapshots are out of order', () => {
    expect(
      calculatePortfolioUnrealizedGainLoss([
        {
          accountKind: 'PEA',
          positions: [createPosition({ id: 'position-1' })],
          transactions: [
            createTransaction({
              id: 'transaction-1',
              kind: PORTFOLIO_TRANSACTION_KINDS.buy,
              amount: '1000.00',
              portfolioPositionId: 'position-1',
              quantity: '10.00000000',
            }),
          ],
          valuationSnapshots: [
            createSnapshot({
              id: 'snapshot-new',
              portfolioPositionId: 'position-1',
              valuedAt: new Date('2026-03-31T00:00:00.000Z'),
              value: '1300.00',
            }),
            createSnapshot({
              id: 'snapshot-old',
              portfolioPositionId: 'position-1',
              valuedAt: new Date('2026-01-31T00:00:00.000Z'),
              value: '900.00',
            }),
          ],
        },
      ]),
    ).toEqual({
      amount: '300.00',
      costBasisTotal: '1000.00',
      currentValueTotal: '1300.00',
      excludedCashAccountNames: [],
      excludedCashValueTotal: '0.00',
      excludedUnmeasurablePositions: [],
      excludedUnmeasurablePositionsCount: 0,
      excludedUnmeasurableValueTotal: '0.00',
      rate: 0.3,
    });
  });

  it('combines measurable unrealized gain and loss across several accounts', () => {
    expect(
      calculatePortfolioUnrealizedGainLoss([
        {
          accountKind: 'PEA',
          positions: [createPosition({ id: 'pea-position' })],
          transactions: [
            createTransaction({
              id: 'transaction-1',
              kind: PORTFOLIO_TRANSACTION_KINDS.buy,
              amount: '1000.00',
              portfolioPositionId: 'pea-position',
              quantity: '10.00000000',
            }),
          ],
          valuationSnapshots: [
            createSnapshot({
              id: 'snapshot-1',
              portfolioPositionId: 'pea-position',
              value: '1300.00',
            }),
          ],
        },
        {
          accountKind: 'LIFE_INSURANCE',
          positions: [createPosition({ id: 'life-position' })],
          transactions: [
            createTransaction({
              id: 'transaction-2',
              kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
              amount: '2000.00',
              portfolioPositionId: 'life-position',
            }),
          ],
          valuationSnapshots: [
            createSnapshot({
              id: 'snapshot-2',
              portfolioPositionId: 'life-position',
              value: '1900.00',
            }),
          ],
        },
      ]),
    ).toEqual({
      amount: '200.00',
      costBasisTotal: '3000.00',
      currentValueTotal: '3200.00',
      excludedCashAccountNames: [],
      excludedCashValueTotal: '0.00',
      excludedUnmeasurablePositions: [],
      excludedUnmeasurablePositionsCount: 0,
      excludedUnmeasurableValueTotal: '0.00',
      rate: 20000 / 300000,
    });
  });

  it('handles crypto decimal quantities when deriving cost basis', () => {
    expect(
      calculatePortfolioUnrealizedGainLoss([
        {
          accountKind: 'CRYPTO',
          positions: [createPosition({ id: 'btc-position' })],
          transactions: [
            createTransaction({
              id: 'transaction-1',
              kind: PORTFOLIO_TRANSACTION_KINDS.buy,
              amount: '4100.00',
              portfolioPositionId: 'btc-position',
              quantity: '0.06500000',
            }),
            createTransaction({
              id: 'transaction-2',
              kind: PORTFOLIO_TRANSACTION_KINDS.sell,
              amount: '1000.00',
              portfolioPositionId: 'btc-position',
              quantity: '0.01500000',
            }),
          ],
          valuationSnapshots: [
            createSnapshot({
              id: 'snapshot-1',
              portfolioPositionId: 'btc-position',
              value: '5200.00',
            }),
          ],
        },
      ]),
    ).toEqual({
      amount: '2046.15',
      costBasisTotal: '3153.85',
      currentValueTotal: '5200.00',
      excludedCashAccountNames: [],
      excludedCashValueTotal: '0.00',
      excludedUnmeasurablePositions: [],
      excludedUnmeasurablePositionsCount: 0,
      excludedUnmeasurableValueTotal: '0.00',
      rate: 204615 / 315385,
    });
  });

  it('includes persisted buy fees through the transaction amount cost basis', () => {
    expect(
      calculatePortfolioUnrealizedGainLoss([
        {
          accountKind: 'PEA',
          positions: [createPosition({ id: 'position-1' })],
          transactions: [
            createTransaction({
              id: 'transaction-1',
              kind: PORTFOLIO_TRANSACTION_KINDS.buy,
              amount: '1005.00',
              feeAmount: '5.00',
              portfolioPositionId: 'position-1',
              quantity: '10.00000000',
            }),
          ],
          valuationSnapshots: [
            createSnapshot({
              id: 'snapshot-1',
              portfolioPositionId: 'position-1',
              value: '1100.00',
            }),
          ],
        },
      ]),
    ).toEqual({
      amount: '95.00',
      costBasisTotal: '1005.00',
      currentValueTotal: '1100.00',
      excludedCashAccountNames: [],
      excludedCashValueTotal: '0.00',
      excludedUnmeasurablePositions: [],
      excludedUnmeasurablePositionsCount: 0,
      excludedUnmeasurableValueTotal: '0.00',
      rate: 9500 / 100500,
    });
  });

  it('floors amount-only cost basis at zero when sells exceed basis', () => {
    expect(
      calculatePortfolioUnrealizedGainLoss([
        {
          accountKind: 'LIFE_INSURANCE',
          positions: [createPosition({ id: 'position-1' })],
          transactions: [
            createTransaction({
              id: 'transaction-1',
              kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
              amount: '1000.00',
              portfolioPositionId: 'position-1',
            }),
            createTransaction({
              id: 'transaction-2',
              kind: PORTFOLIO_TRANSACTION_KINDS.sell,
              amount: '1500.00',
              portfolioPositionId: 'position-1',
            }),
          ],
          valuationSnapshots: [
            createSnapshot({
              id: 'snapshot-1',
              portfolioPositionId: 'position-1',
              value: '0.00',
            }),
          ],
        },
      ]),
    ).toBeNull();
  });

  it('reports positions with incoherent cost basis instead of rendering extreme losses', () => {
    expect(
      calculatePortfolioUnrealizedGainLoss([
        {
          accountKind: 'PEA',
          positions: [createPosition({ id: 'position-1' })],
          transactions: [
            createTransaction({
              id: 'transaction-1',
              kind: PORTFOLIO_TRANSACTION_KINDS.buy,
              amount: '6666666833631.00',
              portfolioPositionId: 'position-1',
              quantity: '1.00000000',
            }),
          ],
          valuationSnapshots: [
            createSnapshot({
              id: 'snapshot-1',
              portfolioPositionId: 'position-1',
              value: '168486.00',
            }),
          ],
        },
      ]),
    ).toEqual({
      amount: null,
      costBasisTotal: '0.00',
      currentValueTotal: '0.00',
      excludedCashAccountNames: [],
      excludedCashValueTotal: '0.00',
      excludedUnmeasurablePositions: [
        {
          accountName: 'Compte',
          positionLabel: 'position-1',
        },
      ],
      excludedUnmeasurablePositionsCount: 1,
      excludedUnmeasurableValueTotal: '168486.00',
      rate: null,
    });
  });

  it('keeps coherent positions when another position has incoherent cost basis', () => {
    expect(
      calculatePortfolioUnrealizedGainLoss([
        {
          accountName: 'Compte PEA',
          accountKind: 'PEA',
          positions: [
            createPosition({ id: 'coherent-position' }),
            createPosition({ id: 'incoherent-position' }),
          ],
          transactions: [
            createTransaction({
              id: 'transaction-1',
              kind: PORTFOLIO_TRANSACTION_KINDS.buy,
              amount: '1000.00',
              portfolioPositionId: 'coherent-position',
              quantity: '10.00000000',
            }),
            createTransaction({
              id: 'transaction-2',
              kind: PORTFOLIO_TRANSACTION_KINDS.buy,
              amount: '6666666833631.00',
              portfolioPositionId: 'incoherent-position',
              quantity: '1.00000000',
            }),
          ],
          valuationSnapshots: [
            createSnapshot({
              id: 'snapshot-1',
              portfolioPositionId: 'coherent-position',
              value: '1200.00',
            }),
            createSnapshot({
              id: 'snapshot-2',
              portfolioPositionId: 'incoherent-position',
              value: '168486.00',
            }),
          ],
        },
      ]),
    ).toEqual({
      amount: '200.00',
      costBasisTotal: '1000.00',
      currentValueTotal: '1200.00',
      excludedCashAccountNames: [],
      excludedCashValueTotal: '0.00',
      excludedUnmeasurablePositions: [
        {
          accountName: 'Compte PEA',
          positionLabel: 'incoherent-position',
        },
      ],
      excludedUnmeasurablePositionsCount: 1,
      excludedUnmeasurableValueTotal: '168486.00',
      rate: 0.2,
    });
  });

  it('ignores cash positions when deriving unrealized gain/loss', () => {
    expect(
      calculatePortfolioUnrealizedGainLoss([
        {
          accountKind: 'BROKERAGE',
          positions: [
            createPosition({ id: 'cash-position', assetType: 'CASH' }),
            createPosition({ id: 'invested-position', assetType: 'ETF' }),
          ],
          transactions: [
            createTransaction({
              id: 'transaction-1',
              kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
              amount: '-6666666636666.00',
              portfolioPositionId: 'cash-position',
            }),
            createTransaction({
              id: 'transaction-2',
              kind: PORTFOLIO_TRANSACTION_KINDS.buy,
              amount: '1000.00',
              portfolioPositionId: 'invested-position',
              quantity: '10.00000000',
            }),
          ],
          valuationSnapshots: [
            createSnapshot({
              id: 'snapshot-1',
              portfolioPositionId: 'cash-position',
              positionAssetType: 'CASH',
              value: '-6666666636666.00',
            }),
            createSnapshot({
              id: 'snapshot-2',
              portfolioPositionId: 'invested-position',
              value: '1200.00',
            }),
          ],
        },
      ]),
    ).toEqual({
      amount: '200.00',
      costBasisTotal: '1000.00',
      currentValueTotal: '1200.00',
      excludedCashAccountNames: ['Compte'],
      excludedCashValueTotal: '-6666666636666.00',
      excludedUnmeasurablePositions: [],
      excludedUnmeasurablePositionsCount: 0,
      excludedUnmeasurableValueTotal: '0.00',
      rate: 0.2,
    });
  });

  it('ignores bank savings balances instead of reporting them as cash exclusions', () => {
    expect(
      calculatePortfolioUnrealizedGainLoss([
        {
          accountName: 'Livret A',
          accountKind: 'LIVRET_A',
          positions: [
            createPosition({ id: 'bank-balance', assetType: 'CASH' }),
          ],
          transactions: [
            createTransaction({
              id: 'transaction-1',
              kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
              amount: '6300.00',
              portfolioPositionId: 'bank-balance',
            }),
          ],
          valuationSnapshots: [
            createSnapshot({
              id: 'snapshot-1',
              portfolioPositionId: 'bank-balance',
              positionAssetType: 'CASH',
              value: '6300.00',
            }),
          ],
        },
      ]),
    ).toBeNull();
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
});

function createPosition(
  overrides: Partial<PortfolioPositionSummary> &
    Pick<PortfolioPositionSummary, 'id'>,
): PortfolioPositionSummary {
  const now = new Date('2026-01-01T00:00:00.000Z');

  return {
    assetType: overrides.assetType ?? 'ETF',
    createdAt: overrides.createdAt ?? now,
    id: overrides.id,
    isin: overrides.isin ?? null,
    isArchived: overrides.isArchived ?? false,
    label: overrides.label ?? overrides.id,
    symbol: overrides.symbol ?? null,
    updatedAt: overrides.updatedAt ?? now,
  };
}

function createTransaction(
  overrides: Partial<PortfolioTransactionSummary> &
    Pick<
      PortfolioTransactionSummary,
      'amount' | 'id' | 'kind' | 'portfolioPositionId'
    >,
): PortfolioTransactionSummary {
  const executedAt =
    overrides.executedAt ?? new Date('2026-01-01T00:00:00.000Z');
  const transactionDefaults: Omit<
    PortfolioTransactionSummary,
    'amount' | 'id' | 'kind' | 'portfolioPositionId'
  > = {
    assetIsin: null,
    assetLabel: null,
    assetSymbol: null,
    assetType: null,
    createdAt: executedAt,
    currency: 'EUR',
    description: null,
    executedAt,
    feeAmount: null,
    quantity: null,
    unitPrice: null,
    updatedAt: executedAt,
  };

  return {
    ...transactionDefaults,
    ...overrides,
    id: overrides.id,
    amount: overrides.amount,
    kind: overrides.kind,
    portfolioPositionId: overrides.portfolioPositionId,
  };
}

function createSnapshot(
  overrides: Partial<PortfolioValuationSnapshotSummary> &
    Pick<
      PortfolioValuationSnapshotSummary,
      'id' | 'portfolioPositionId' | 'value'
    >,
): PortfolioValuationSnapshotSummary {
  const valuedAt = overrides.valuedAt ?? new Date('2026-01-31T00:00:00.000Z');

  return {
    createdAt: overrides.createdAt ?? valuedAt,
    id: overrides.id,
    portfolioPositionId: overrides.portfolioPositionId,
    positionAssetType: overrides.positionAssetType ?? 'ETF',
    positionLabel: overrides.positionLabel ?? overrides.portfolioPositionId,
    positionSymbol: overrides.positionSymbol ?? null,
    source: overrides.source ?? 'MANUAL',
    updatedAt: overrides.updatedAt ?? valuedAt,
    valuedAt,
    value: overrides.value,
  };
}
