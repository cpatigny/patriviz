import { describe, expect, it } from '@jest/globals';

import {
  calculatePortfolioAccountValuationTimeline,
  calculateCurrentPortfolioWealthValue,
  calculatePortfolioWealthValuationTimeline,
  calculatePortfolioValuationDateCoverage,
  createPortfolioCurrentAccountValuationPoint,
  createPortfolioValuationSnapshots,
  getExpectedPortfolioValuationPositionsAtDate,
  updatePortfolioValuationSnapshot,
} from './portfolio-valuations';
import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_TRANSACTION_KINDS,
} from '@/lib/constants/portfolio';
import type {
  PortfolioPositionSummary,
  PortfolioTransactionSummary,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';
import {
  createPortfolioPositionSummary as createPosition,
  createPortfolioTransactionSummary as createTransaction,
  createPortfolioValuationSnapshotSummary as createSnapshot,
} from '@/tests/support/portfolio-builders';

describe('portfolio valuations', () => {
  it.each([
    { kind: 'BUY', amount: '1010.00', feeAmount: '10.00' },
    { kind: 'ARBITRAGE_IN', amount: '1000.00', feeAmount: null },
  ] as const)(
    'includes intervening $kind capital once in amount-only sale proceeds',
    ({ kind, amount, feeAmount }) => {
      const support = {
        portfolioPositionId: 'position-1',
        quantity: null,
        feeAmount: null,
      };
      const [latest] = calculatePortfolioAccountValuationTimeline(
        [
          createTransaction({
            ...support,
            id: 'initial',
            kind: 'BUY',
            amount: '900.00',
            executedAt: new Date('2026-01-01'),
          }),
          createTransaction({
            ...support,
            id: 'additional',
            kind,
            amount,
            feeAmount,
            executedAt: new Date('2026-02-02'),
          }),
          createTransaction({
            ...support,
            id: 'first-sale',
            kind: 'SELL',
            amount: '990.00',
            feeAmount: '10.00',
            executedAt: new Date('2026-02-03'),
          }),
          createTransaction({
            ...support,
            id: 'second-sale',
            kind: 'SELL',
            amount: '100.00',
            executedAt: new Date('2026-02-04'),
          }),
        ],
        [
          createSnapshot({
            valuedAt: new Date('2026-02-01'),
            value: '1000.00',
          }),
        ],
        [createPosition()],
        PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
      );
      expect(latest?.positionValueTotal).toBe('900.00');
    },
  );

  it.each([
    { kind: 'SELL', amount: '990.00' },
    { kind: 'ARBITRAGE_OUT', amount: '1000.00' },
  ] as const)(
    'deducts the gross disposal exactly once for $kind with fees',
    ({ kind, amount }) => {
      const support = { portfolioPositionId: 'position-1', quantity: null };
      const [latest] = calculatePortfolioAccountValuationTimeline(
        [
          createTransaction({
            ...support,
            id: 'purchase',
            kind: 'BUY',
            amount: '10000.00',
            executedAt: new Date('2026-01-01'),
          }),
          createTransaction({
            ...support,
            id: 'disposal',
            kind,
            amount,
            feeAmount: '10.00',
            executedAt: new Date('2026-03-01'),
          }),
        ],
        [
          createSnapshot({
            valuedAt: new Date('2026-02-01'),
            value: '12000.00',
          }),
        ],
        [createPosition()],
        PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
      );
      expect(latest?.positionValueTotal).toBe('11000.00');
    },
  );

  it('preserves amount-only gains when a sale equals the original contribution', () => {
    const movement = {
      portfolioPositionId: 'position-1',
      quantity: null,
      amount: '10000.00',
    };
    const timeline = calculatePortfolioAccountValuationTimeline(
      [
        createTransaction({
          ...movement,
          id: 'buy',
          kind: 'BUY',
          executedAt: new Date('2026-01-01'),
        }),
        createTransaction({
          ...movement,
          id: 'sell',
          kind: 'SELL',
          executedAt: new Date('2026-03-01'),
        }),
      ],
      [
        createSnapshot({ valuedAt: new Date('2026-02-01'), value: '12000.00' }),
        createSnapshot({
          id: 'updated',
          valuedAt: new Date('2026-04-01'),
          value: '2010.00',
        }),
      ],
      [createPosition()],
      PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
    );
    expect(timeline).toMatchObject([
      {
        positionValueTotal: '2010.00',
        valuationCoverage: { isComplete: true, totalPositionsCount: 1 },
      },
      {
        positionValueTotal: '2000.00',
        valuationCoverage: { isComplete: false, totalPositionsCount: 1 },
      },
      { positionValueTotal: '12000.00' },
    ]);
  });
  it('creates several valuation snapshots for one shared valuation date', async () => {
    const findAccessiblePortfolioPosition = async (
      profileId: string,
      accountId: string,
      positionId: string,
    ) => ({
      assetType: 'ETF' as const,
      id: positionId,
      isin: null,
      label: `${profileId}-${accountId}-${positionId}`,
      symbol: null,
    });
    const upsertPortfolioValuationSnapshots = async (
      inputs: readonly {
        portfolioPositionId: string;
        source: 'MANUAL';
        valuedAt: Date;
        value: string;
      }[],
    ) =>
      inputs.map((input) =>
        createSnapshot({
          id: `snapshot-${input.portfolioPositionId}`,
          portfolioPositionId: input.portfolioPositionId,
          positionLabel: input.portfolioPositionId,
          valuedAt: input.valuedAt,
          value: input.value,
        }),
      );

    await expect(
      createPortfolioValuationSnapshots(
        findAccessiblePortfolioPosition,
        upsertPortfolioValuationSnapshots,
        {
          accountId: 'account-1',
          profileId: 'profile-1',
          valuedAt: '2025-12-31',
          entries: [
            { positionId: 'position-1', value: '500' },
            { positionId: 'position-2', value: '1250.50' },
          ],
        },
      ),
    ).resolves.toMatchObject({
      ok: true,
      snapshots: [
        {
          portfolioPositionId: 'position-1',
          value: '500',
        },
        {
          portfolioPositionId: 'position-2',
          value: '1250.50',
        },
      ],
    });
  });

  it('rejects an impossible shared valuation date', async () => {
    const findAccessiblePortfolioPosition = async () => ({
      assetType: 'ETF' as const,
      id: 'position-1',
      isin: null,
      label: 'Position',
      symbol: null,
    });
    const upsertPortfolioValuationSnapshots = async () => [];

    await expect(
      createPortfolioValuationSnapshots(
        findAccessiblePortfolioPosition,
        upsertPortfolioValuationSnapshots,
        {
          accountId: 'account-1',
          profileId: 'profile-1',
          valuedAt: '2026-02-31',
          entries: [{ positionId: 'position-1', value: '500' }],
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: 'INVALID_VALUED_AT',
    });
  });

  it('rejects a future shared valuation date', async () => {
    const findAccessiblePortfolioPosition = async () => ({
      assetType: 'ETF' as const,
      id: 'position-1',
      isin: null,
      label: 'Position',
      symbol: null,
    });
    const upsertPortfolioValuationSnapshots = async () => [];

    await expect(
      createPortfolioValuationSnapshots(
        findAccessiblePortfolioPosition,
        upsertPortfolioValuationSnapshots,
        {
          accountId: 'account-1',
          profileId: 'profile-1',
          valuedAt: '9999-12-31',
          entries: [{ positionId: 'position-1', value: '500' }],
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: 'INVALID_VALUED_AT',
    });
  });

  it('does not persist a batch when a later valuation entry is inaccessible', async () => {
    const persistedInputs: unknown[] = [];
    const findAccessiblePortfolioPosition = async (
      _profileId: string,
      _accountId: string,
      positionId: string,
    ) =>
      positionId === 'missing-position'
        ? null
        : {
            assetType: 'ETF' as const,
            id: positionId,
            isin: null,
            label: positionId,
            symbol: null,
          };
    const upsertPortfolioValuationSnapshots = async (
      inputs: readonly unknown[],
    ) => {
      persistedInputs.push(...inputs);
      return [];
    };

    await expect(
      createPortfolioValuationSnapshots(
        findAccessiblePortfolioPosition,
        upsertPortfolioValuationSnapshots,
        {
          accountId: 'account-1',
          profileId: 'profile-1',
          valuedAt: '2025-12-31',
          entries: [
            { positionId: 'position-1', value: '500' },
            { positionId: 'missing-position', value: '1250.50' },
          ],
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: 'POSITION_NOT_FOUND',
    });
    expect(persistedInputs).toEqual([]);
  });

  it('derives one dated account valuation history from snapshots and cash movements', () => {
    const transactions: PortfolioTransactionSummary[] = [
      createTransaction({
        id: 'transaction-1',
        kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
        amount: '1000.00',
        executedAt: new Date('2025-12-01T00:00:00.000Z'),
      }),
      createTransaction({
        id: 'transaction-2',
        kind: PORTFOLIO_TRANSACTION_KINDS.buy,
        amount: '400.00',
        executedAt: new Date('2025-12-10T00:00:00.000Z'),
        portfolioPositionId: 'position-1',
        assetLabel: 'Amundi MSCI World ETF',
        quantity: '1.00000000',
        unitPrice: '400.00000000',
      }),
      createTransaction({
        id: 'transaction-3',
        kind: PORTFOLIO_TRANSACTION_KINDS.buy,
        amount: '100.00',
        executedAt: new Date('2025-12-20T00:00:00.000Z'),
        portfolioPositionId: 'position-2',
        assetLabel: 'Bitcoin',
        quantity: '0.01000000',
        unitPrice: '10000.00000000',
      }),
    ];

    const snapshots: PortfolioValuationSnapshotSummary[] = [
      createSnapshot({
        id: 'snapshot-1',
        portfolioPositionId: 'position-1',
        positionLabel: 'Amundi MSCI World ETF',
        positionSymbol: 'CW8',
        valuedAt: new Date('2025-12-15T00:00:00.000Z'),
        value: '420.00',
      }),
      createSnapshot({
        id: 'snapshot-2',
        portfolioPositionId: 'position-2',
        positionLabel: 'Bitcoin',
        positionSymbol: 'BTC',
        valuedAt: new Date('2025-12-31T00:00:00.000Z'),
        value: '120.00',
      }),
      createSnapshot({
        id: 'snapshot-3',
        portfolioPositionId: 'position-1',
        positionLabel: 'Amundi MSCI World ETF',
        positionSymbol: 'CW8',
        valuedAt: new Date('2025-12-31T00:00:00.000Z'),
        value: '450.00',
      }),
    ];
    const positions: PortfolioPositionSummary[] = [
      createPosition({ id: 'position-1', label: 'Amundi MSCI World ETF' }),
      createPosition({ id: 'position-2', label: 'Bitcoin' }),
    ];

    expect(
      calculatePortfolioAccountValuationTimeline(
        transactions,
        snapshots,
        positions,
      ),
    ).toEqual([
      {
        valuedAt: new Date('2025-12-31T00:00:00.000Z'),
        cashBalance: '500.00',
        positionValueTotal: '570.00',
        totalValue: '1070.00',
        valuationCoverage: {
          expectedPositionIds: ['position-1', 'position-2'],
          isComplete: true,
          totalPositionsCount: 2,
          valuedPositionsCount: 2,
        },
        positions: [
          {
            portfolioPositionId: 'position-1',
            positionLabel: 'Amundi MSCI World ETF',
            positionSymbol: 'CW8',
            value: '450.00',
          },
          {
            portfolioPositionId: 'position-2',
            positionLabel: 'Bitcoin',
            positionSymbol: 'BTC',
            value: '120.00',
          },
        ],
      },
      {
        valuedAt: new Date('2025-12-15T00:00:00.000Z'),
        cashBalance: '600.00',
        positionValueTotal: '420.00',
        totalValue: '1020.00',
        valuationCoverage: {
          expectedPositionIds: ['position-1', 'position-2'],
          isComplete: false,
          totalPositionsCount: 2,
          valuedPositionsCount: 1,
        },
        positions: [
          {
            portfolioPositionId: 'position-1',
            positionLabel: 'Amundi MSCI World ETF',
            positionSymbol: 'CW8',
            value: '420.00',
          },
        ],
      },
    ]);
  });

  it('uses business dates rather than creation dates for retroactive timeline points', () => {
    const transactions: PortfolioTransactionSummary[] = [
      createTransaction({
        id: 'transaction-1',
        kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
        amount: '1000.00',
        executedAt: new Date('2025-12-01T00:00:00.000Z'),
        createdAt: new Date('2026-01-10T10:00:00.000Z'),
      }),
      createTransaction({
        id: 'transaction-2',
        kind: PORTFOLIO_TRANSACTION_KINDS.buy,
        amount: '250.00',
        executedAt: new Date('2025-12-10T00:00:00.000Z'),
        createdAt: new Date('2026-01-11T10:00:00.000Z'),
        portfolioPositionId: 'position-1',
        assetLabel: 'Amundi MSCI World ETF',
        quantity: '1.00000000',
        unitPrice: '250.00000000',
      }),
      createTransaction({
        id: 'transaction-3',
        kind: PORTFOLIO_TRANSACTION_KINDS.dividend,
        amount: '25.00',
        executedAt: new Date('2025-12-20T00:00:00.000Z'),
        createdAt: new Date('2026-01-12T10:00:00.000Z'),
        portfolioPositionId: 'position-1',
        assetLabel: 'Amundi MSCI World ETF',
      }),
    ];
    const snapshots: PortfolioValuationSnapshotSummary[] = [
      createSnapshot({
        id: 'snapshot-1',
        portfolioPositionId: 'position-1',
        positionLabel: 'Amundi MSCI World ETF',
        positionSymbol: 'CW8',
        valuedAt: new Date('2025-12-31T00:00:00.000Z'),
        createdAt: new Date('2025-12-15T10:00:00.000Z'),
        value: '300.00',
      }),
    ];

    expect(
      calculatePortfolioAccountValuationTimeline(transactions, snapshots),
    ).toEqual([
      {
        valuedAt: new Date('2025-12-31T00:00:00.000Z'),
        cashBalance: '775.00',
        positionValueTotal: '300.00',
        totalValue: '1075.00',
        valuationCoverage: {
          expectedPositionIds: ['position-1'],
          isComplete: true,
          totalPositionsCount: 1,
          valuedPositionsCount: 1,
        },
        positions: [
          {
            portfolioPositionId: 'position-1',
            positionLabel: 'Amundi MSCI World ETF',
            positionSymbol: 'CW8',
            value: '300.00',
          },
        ],
      },
    ]);
  });

  it('keeps bank-savings valuation totals equal to the stated balance', () => {
    const transactions: PortfolioTransactionSummary[] = [
      createTransaction({
        id: 'transaction-1',
        kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
        amount: '1000.00',
        executedAt: new Date('2026-06-01T00:00:00.000Z'),
      }),
    ];
    const snapshots: PortfolioValuationSnapshotSummary[] = [
      createSnapshot({
        id: 'snapshot-1',
        portfolioPositionId: 'balance-position',
        positionLabel: 'Solde du compte',
        valuedAt: new Date('2026-06-28T00:00:00.000Z'),
        value: '2500.00',
      }),
    ];
    const positions: PortfolioPositionSummary[] = [
      createPosition({ id: 'balance-position', label: 'Solde du compte' }),
    ];

    expect(
      calculatePortfolioAccountValuationTimeline(
        transactions,
        snapshots,
        positions,
        PORTFOLIO_ACCOUNT_KINDS.livretA,
      )[0],
    ).toMatchObject({
      cashBalance: '1000.00',
      positionValueTotal: '2500.00',
      totalValue: '2500.00',
    });
  });

  it('keeps current bank-savings values equal to the latest stated balance', () => {
    expect(
      createPortfolioCurrentAccountValuationPoint(
        createAccountTimelinePoint({
          totalValue: '2500.00',
          valuedAt: new Date('2026-06-28T00:00:00.000Z'),
        }),
        '1000.00',
        PORTFOLIO_ACCOUNT_KINDS.livretA,
      ),
    ).toMatchObject({
      cashBalance: '1000.00',
      positionValueTotal: '2500.00',
      totalValue: '2500.00',
    });
  });

  it('includes same-day transactions in the valuation timeline point', () => {
    const transactions: PortfolioTransactionSummary[] = [
      createTransaction({
        id: 'transaction-1',
        kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
        amount: '1000.00',
        executedAt: new Date('2025-12-31T00:00:00.000Z'),
      }),
      createTransaction({
        id: 'transaction-2',
        kind: PORTFOLIO_TRANSACTION_KINDS.buy,
        amount: '400.00',
        executedAt: new Date('2025-12-31T00:00:00.000Z'),
        portfolioPositionId: 'position-1',
        assetLabel: 'Amundi MSCI World ETF',
        quantity: '1.00000000',
        unitPrice: '400.00000000',
      }),
    ];
    const snapshots: PortfolioValuationSnapshotSummary[] = [
      createSnapshot({
        id: 'snapshot-1',
        portfolioPositionId: 'position-1',
        positionLabel: 'Amundi MSCI World ETF',
        positionSymbol: 'CW8',
        valuedAt: new Date('2025-12-31T00:00:00.000Z'),
        value: '420.00',
      }),
    ];

    expect(
      calculatePortfolioAccountValuationTimeline(transactions, snapshots),
    ).toMatchObject([
      {
        cashBalance: '600.00',
        positionValueTotal: '420.00',
        totalValue: '1020.00',
      },
    ]);
  });

  it('keeps valuation points before any transaction history', () => {
    const transactions: PortfolioTransactionSummary[] = [
      createTransaction({
        id: 'transaction-1',
        kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
        amount: '1000.00',
        executedAt: new Date('2025-12-10T00:00:00.000Z'),
      }),
    ];
    const snapshots: PortfolioValuationSnapshotSummary[] = [
      createSnapshot({
        id: 'snapshot-1',
        portfolioPositionId: 'position-1',
        positionLabel: 'Amundi MSCI World ETF',
        valuedAt: new Date('2025-12-05T00:00:00.000Z'),
        value: '100.00',
      }),
    ];

    expect(
      calculatePortfolioAccountValuationTimeline(transactions, snapshots),
    ).toMatchObject([
      {
        valuedAt: new Date('2025-12-05T00:00:00.000Z'),
        cashBalance: '0.00',
        positionValueTotal: '100.00',
        totalValue: '100.00',
      },
    ]);
  });

  it('carries previous position valuations while marking date coverage partial', () => {
    const positions: PortfolioPositionSummary[] = [
      createPosition({ id: 'position-1', label: 'Amundi MSCI World ETF' }),
      createPosition({ id: 'position-2', label: 'Air Liquide' }),
    ];
    const snapshots: PortfolioValuationSnapshotSummary[] = [
      createSnapshot({
        id: 'snapshot-1',
        portfolioPositionId: 'position-1',
        positionLabel: 'Amundi MSCI World ETF',
        valuedAt: new Date('2025-12-15T00:00:00.000Z'),
        value: '500.00',
      }),
      createSnapshot({
        id: 'snapshot-2',
        portfolioPositionId: 'position-2',
        positionLabel: 'Air Liquide',
        valuedAt: new Date('2025-12-15T00:00:00.000Z'),
        value: '200.00',
      }),
      createSnapshot({
        id: 'snapshot-3',
        portfolioPositionId: 'position-1',
        positionLabel: 'Amundi MSCI World ETF',
        valuedAt: new Date('2025-12-31T00:00:00.000Z'),
        value: '550.00',
      }),
    ];

    expect(
      calculatePortfolioAccountValuationTimeline([], snapshots, positions)[0],
    ).toMatchObject({
      positionValueTotal: '750.00',
      positions: [
        {
          portfolioPositionId: 'position-2',
          value: '200.00',
        },
        {
          portfolioPositionId: 'position-1',
          value: '550.00',
        },
      ],
      valuationCoverage: {
        isComplete: false,
        totalPositionsCount: 2,
        valuedPositionsCount: 1,
      },
      valuedAt: new Date('2025-12-31T00:00:00.000Z'),
    });
  });

  it('keeps older valuation dates complete after a later position is added', () => {
    const positions: PortfolioPositionSummary[] = [
      createPosition({ id: 'position-1', label: 'Amundi MSCI World ETF' }),
      createPosition({ id: 'position-later', label: 'New later position' }),
    ];
    const snapshots: PortfolioValuationSnapshotSummary[] = [
      createSnapshot({
        id: 'snapshot-1',
        portfolioPositionId: 'position-1',
        positionLabel: 'Amundi MSCI World ETF',
        valuedAt: new Date('2025-12-31T00:00:00.000Z'),
        value: '500.00',
      }),
      createSnapshot({
        id: 'snapshot-later',
        portfolioPositionId: 'position-later',
        positionLabel: 'New later position',
        valuedAt: new Date('2026-02-28T00:00:00.000Z'),
        value: '200.00',
      }),
    ];

    expect(
      calculatePortfolioAccountValuationTimeline(
        [],
        snapshots,
        positions,
        PORTFOLIO_ACCOUNT_KINDS.pea,
      ).at(-1),
    ).toMatchObject({
      valuationCoverage: {
        isComplete: true,
        totalPositionsCount: 1,
        valuedPositionsCount: 1,
      },
      valuedAt: new Date('2025-12-31T00:00:00.000Z'),
    });
  });

  it('expects a position on old valuation dates when an old buy exists', () => {
    const positions: PortfolioPositionSummary[] = [
      createPosition({ id: 'position-1', label: 'Amundi MSCI World ETF' }),
      createPosition({ id: 'position-2', label: 'Air Liquide' }),
    ];
    const transactions: PortfolioTransactionSummary[] = [
      createTransaction({
        amount: '1000.00',
        executedAt: new Date('2025-01-01T00:00:00.000Z'),
        id: 'transaction-1',
        kind: PORTFOLIO_TRANSACTION_KINDS.buy,
        portfolioPositionId: 'position-1',
        quantity: '10.00000000',
      }),
      createTransaction({
        amount: '200.00',
        executedAt: new Date('2025-02-01T00:00:00.000Z'),
        id: 'transaction-2',
        kind: PORTFOLIO_TRANSACTION_KINDS.buy,
        portfolioPositionId: 'position-2',
        quantity: '2.00000000',
      }),
    ];
    const snapshots: PortfolioValuationSnapshotSummary[] = [
      createSnapshot({
        id: 'snapshot-1',
        portfolioPositionId: 'position-1',
        positionLabel: 'Amundi MSCI World ETF',
        valuedAt: new Date('2025-12-31T00:00:00.000Z'),
        value: '500.00',
      }),
    ];

    const timeline = calculatePortfolioAccountValuationTimeline(
      transactions,
      snapshots,
      positions,
      PORTFOLIO_ACCOUNT_KINDS.pea,
    );

    expect(timeline[0]).toMatchObject({
      valuationCoverage: {
        isComplete: false,
        totalPositionsCount: 2,
        valuedPositionsCount: 1,
      },
    });
  });

  it('carries only unsold units and never resurrects an old mark after a round trip', () => {
    const trades = [
      createTransaction({
        id: 'buy',
        kind: PORTFOLIO_TRANSACTION_KINDS.buy,
        portfolioPositionId: 'p',
        amount: '1000.00',
        quantity: '10',
        executedAt: new Date('2026-01-01'),
      }),
      createTransaction({
        id: 'partial',
        kind: PORTFOLIO_TRANSACTION_KINDS.sell,
        portfolioPositionId: 'p',
        amount: '480.00',
        quantity: '4',
        executedAt: new Date('2026-02-01'),
      }),
      createTransaction({
        id: 'exit',
        kind: PORTFOLIO_TRANSACTION_KINDS.sell,
        portfolioPositionId: 'p',
        amount: '720.00',
        quantity: '6',
        executedAt: new Date('2026-03-01'),
      }),
      createTransaction({
        id: 'rebuy',
        kind: PORTFOLIO_TRANSACTION_KINDS.buy,
        portfolioPositionId: 'p',
        amount: '100.00',
        quantity: '1',
        executedAt: new Date('2026-03-02'),
      }),
    ];
    const marks = [
      createSnapshot({
        id: 'old',
        portfolioPositionId: 'p',
        positionLabel: 'ETF',
        valuedAt: new Date('2026-01-15'),
        value: '1200.00',
      }),
      createSnapshot({
        id: 'other',
        portfolioPositionId: 'other',
        positionLabel: 'Other',
        valuedAt: new Date('2026-03-03'),
        value: '50.00',
      }),
    ];
    const points = calculatePortfolioAccountValuationTimeline(
      trades,
      marks,
      [createPosition({ id: 'p', label: 'ETF' })],
      PORTFOLIO_ACCOUNT_KINDS.pea,
    );
    expect(points.map((point) => point.positionValueTotal)).toEqual([
      '50.00',
      '0.00',
      '720.00',
      '1200.00',
    ]);
    expect(points[2]?.valuationCoverage.isComplete).toBe(false);
    expect(marks[0]?.value).toBe('1200.00');
  });
  it('excludes positions sold before the valuation date from expected coverage', () => {
    const positions: PortfolioPositionSummary[] = [
      createPosition({ id: 'position-held', label: 'Amundi MSCI World ETF' }),
      createPosition({ id: 'position-sold', label: 'Sold position' }),
    ];
    const transactions: PortfolioTransactionSummary[] = [
      createTransaction({
        amount: '1000.00',
        executedAt: new Date('2025-01-01T00:00:00.000Z'),
        id: 'transaction-held-buy',
        kind: PORTFOLIO_TRANSACTION_KINDS.buy,
        portfolioPositionId: 'position-held',
        quantity: '10.00000000',
      }),
      createTransaction({
        amount: '300.00',
        executedAt: new Date('2025-01-01T00:00:00.000Z'),
        id: 'transaction-sold-buy',
        kind: PORTFOLIO_TRANSACTION_KINDS.buy,
        portfolioPositionId: 'position-sold',
        quantity: '3.00000000',
      }),
      createTransaction({
        amount: '320.00',
        executedAt: new Date('2025-06-01T00:00:00.000Z'),
        id: 'transaction-sold-sell',
        kind: PORTFOLIO_TRANSACTION_KINDS.sell,
        portfolioPositionId: 'position-sold',
        quantity: '3.00000000',
      }),
    ];
    const snapshots: PortfolioValuationSnapshotSummary[] = [
      createSnapshot({
        id: 'snapshot-held',
        portfolioPositionId: 'position-held',
        positionLabel: 'Amundi MSCI World ETF',
        valuedAt: new Date('2025-12-31T00:00:00.000Z'),
        value: '500.00',
      }),
    ];

    expect(
      getExpectedPortfolioValuationPositionsAtDate(
        PORTFOLIO_ACCOUNT_KINDS.pea,
        positions,
        transactions,
        snapshots,
        new Date('2025-12-31T00:00:00.000Z'),
      ).map((position) => position.id),
    ).toEqual(['position-held']);
  });

  it('expects same-day buys in valuation coverage', () => {
    const positions: PortfolioPositionSummary[] = [
      createPosition({ id: 'position-1', label: 'Amundi MSCI World ETF' }),
      createPosition({ id: 'position-2', label: 'Air Liquide' }),
    ];
    const transactions: PortfolioTransactionSummary[] = [
      createTransaction({
        amount: '500.00',
        executedAt: new Date('2025-12-31T00:00:00.000Z'),
        id: 'transaction-1',
        kind: PORTFOLIO_TRANSACTION_KINDS.buy,
        portfolioPositionId: 'position-1',
        quantity: '2.00000000',
      }),
      createTransaction({
        amount: '200.00',
        executedAt: new Date('2025-12-31T00:00:00.000Z'),
        id: 'transaction-2',
        kind: PORTFOLIO_TRANSACTION_KINDS.buy,
        portfolioPositionId: 'position-2',
        quantity: '1.00000000',
      }),
    ];
    const snapshots: PortfolioValuationSnapshotSummary[] = [
      createSnapshot({
        id: 'snapshot-1',
        portfolioPositionId: 'position-1',
        positionLabel: 'Amundi MSCI World ETF',
        valuedAt: new Date('2025-12-31T00:00:00.000Z'),
        value: '520.00',
      }),
    ];

    expect(
      calculatePortfolioAccountValuationTimeline(
        transactions,
        snapshots,
        positions,
        PORTFOLIO_ACCOUNT_KINDS.pea,
      )[0],
    ).toMatchObject({
      valuationCoverage: {
        isComplete: false,
        totalPositionsCount: 2,
        valuedPositionsCount: 1,
      },
    });
  });

  it('treats a same-day full sell as absent from end-of-day coverage', () => {
    const positions: PortfolioPositionSummary[] = [
      createPosition({ id: 'position-held', label: 'Amundi MSCI World ETF' }),
      createPosition({ id: 'position-sold', label: 'Intraday sold' }),
    ];
    const transactions: PortfolioTransactionSummary[] = [
      createTransaction({
        amount: '500.00',
        executedAt: new Date('2025-12-30T00:00:00.000Z'),
        id: 'transaction-held-buy',
        kind: PORTFOLIO_TRANSACTION_KINDS.buy,
        portfolioPositionId: 'position-held',
        quantity: '2.00000000',
      }),
      createTransaction({
        amount: '200.00',
        executedAt: new Date('2025-12-30T00:00:00.000Z'),
        id: 'transaction-sold-buy',
        kind: PORTFOLIO_TRANSACTION_KINDS.buy,
        portfolioPositionId: 'position-sold',
        quantity: '1.00000000',
      }),
      createTransaction({
        amount: '210.00',
        executedAt: new Date('2025-12-31T00:00:00.000Z'),
        id: 'transaction-sold-sell',
        kind: PORTFOLIO_TRANSACTION_KINDS.sell,
        portfolioPositionId: 'position-sold',
        quantity: '1.00000000',
      }),
    ];
    const snapshots: PortfolioValuationSnapshotSummary[] = [
      createSnapshot({
        id: 'snapshot-held',
        portfolioPositionId: 'position-held',
        positionLabel: 'Amundi MSCI World ETF',
        valuedAt: new Date('2025-12-31T00:00:00.000Z'),
        value: '520.00',
      }),
    ];

    expect(
      getExpectedPortfolioValuationPositionsAtDate(
        PORTFOLIO_ACCOUNT_KINDS.pea,
        positions,
        transactions,
        snapshots,
        new Date('2025-12-31T00:00:00.000Z'),
      ).map((position) => position.id),
    ).toEqual(['position-held']);
  });

  it('supports amount-only account holdings when deriving expected coverage', () => {
    const positions: PortfolioPositionSummary[] = [
      createPosition({
        assetType: 'EURO_FUND',
        id: 'euro-fund',
        label: 'Fonds euros',
      }),
      createPosition({
        assetType: 'OPCVM',
        id: 'unit-linked',
        label: 'OPCVM Monde',
      }),
    ];
    const transactions: PortfolioTransactionSummary[] = [
      createTransaction({
        amount: '1000.00',
        executedAt: new Date('2025-01-01T00:00:00.000Z'),
        id: 'transaction-euro',
        kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
        portfolioPositionId: 'euro-fund',
      }),
      createTransaction({
        amount: '500.00',
        executedAt: new Date('2025-01-01T00:00:00.000Z'),
        id: 'transaction-opcvm-buy',
        kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
        portfolioPositionId: 'unit-linked',
      }),
      createTransaction({
        amount: '500.00',
        executedAt: new Date('2025-06-01T00:00:00.000Z'),
        id: 'transaction-opcvm-sell',
        kind: PORTFOLIO_TRANSACTION_KINDS.sell,
        portfolioPositionId: 'unit-linked',
      }),
    ];
    const snapshots: PortfolioValuationSnapshotSummary[] = [
      createSnapshot({
        id: 'snapshot-euro',
        portfolioPositionId: 'euro-fund',
        positionAssetType: 'EURO_FUND',
        positionLabel: 'Fonds euros',
        valuedAt: new Date('2025-12-31T00:00:00.000Z'),
        value: '1020.00',
      }),
    ];

    expect(
      calculatePortfolioAccountValuationTimeline(
        transactions,
        snapshots,
        positions,
        PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
      )[0],
    ).toMatchObject({
      valuationCoverage: {
        isComplete: true,
        totalPositionsCount: 1,
        valuedPositionsCount: 1,
      },
    });
  });

  it('uses first valuation as economic presence before later transactions', () => {
    const positions: PortfolioPositionSummary[] = [
      createPosition({ id: 'position-1', label: 'Amundi MSCI World ETF' }),
    ];
    const transactions: PortfolioTransactionSummary[] = [
      createTransaction({
        amount: '500.00',
        executedAt: new Date('2026-01-15T00:00:00.000Z'),
        id: 'transaction-later',
        kind: PORTFOLIO_TRANSACTION_KINDS.buy,
        portfolioPositionId: 'position-1',
        quantity: '2.00000000',
      }),
    ];
    const snapshots: PortfolioValuationSnapshotSummary[] = [
      createSnapshot({
        id: 'snapshot-before-transaction',
        portfolioPositionId: 'position-1',
        positionLabel: 'Amundi MSCI World ETF',
        valuedAt: new Date('2025-12-31T00:00:00.000Z'),
        value: '480.00',
      }),
    ];

    expect(
      getExpectedPortfolioValuationPositionsAtDate(
        PORTFOLIO_ACCOUNT_KINDS.pea,
        positions,
        transactions,
        snapshots,
        new Date('2025-12-31T00:00:00.000Z'),
      ).map((position) => position.id),
    ).toEqual(['position-1']);
  });

  it('keeps archived positions in expected coverage when they were held historically', () => {
    const positions: PortfolioPositionSummary[] = [
      createPosition({ id: 'active-position', label: 'Amundi MSCI World ETF' }),
      createPosition({
        id: 'archived-position',
        isArchived: true,
        label: 'Archived historical line',
      }),
    ];
    const transactions: PortfolioTransactionSummary[] = [
      createTransaction({
        amount: '500.00',
        executedAt: new Date('2025-01-01T00:00:00.000Z'),
        id: 'transaction-active',
        kind: PORTFOLIO_TRANSACTION_KINDS.buy,
        portfolioPositionId: 'active-position',
        quantity: '2.00000000',
      }),
      createTransaction({
        amount: '300.00',
        executedAt: new Date('2025-01-01T00:00:00.000Z'),
        id: 'transaction-archived',
        kind: PORTFOLIO_TRANSACTION_KINDS.buy,
        portfolioPositionId: 'archived-position',
        quantity: '3.00000000',
      }),
    ];
    const snapshots: PortfolioValuationSnapshotSummary[] = [
      createSnapshot({
        id: 'snapshot-active',
        portfolioPositionId: 'active-position',
        positionLabel: 'Amundi MSCI World ETF',
        valuedAt: new Date('2025-12-31T00:00:00.000Z'),
        value: '520.00',
      }),
    ];

    expect(
      getExpectedPortfolioValuationPositionsAtDate(
        PORTFOLIO_ACCOUNT_KINDS.pea,
        positions,
        transactions,
        snapshots,
        new Date('2025-12-31T00:00:00.000Z'),
      ).map((position) => position.id),
    ).toEqual(['active-position', 'archived-position']);
  });

  it('keeps archived positions in historical valuation coverage when passed as tracked positions', () => {
    const positions: PortfolioPositionSummary[] = [
      createPosition({ id: 'active-position', label: 'Amundi MSCI World ETF' }),
      createPosition({
        id: 'archived-position',
        isArchived: true,
        label: 'Ancienne ligne',
      }),
    ];
    const snapshots: PortfolioValuationSnapshotSummary[] = [
      createSnapshot({
        id: 'snapshot-1',
        portfolioPositionId: 'active-position',
        positionLabel: 'Amundi MSCI World ETF',
        valuedAt: new Date('2025-12-31T00:00:00.000Z'),
        value: '500.00',
      }),
      createSnapshot({
        id: 'snapshot-2',
        portfolioPositionId: 'archived-position',
        positionLabel: 'Ancienne ligne',
        valuedAt: new Date('2025-12-31T00:00:00.000Z'),
        value: '100.00',
      }),
    ];

    expect(
      calculatePortfolioAccountValuationTimeline([], snapshots, positions),
    ).toMatchObject([
      {
        positionValueTotal: '600.00',
        valuationCoverage: {
          isComplete: true,
          totalPositionsCount: 2,
          valuedPositionsCount: 2,
        },
      },
    ]);
  });

  it('does not create cash-only timeline points before the first valuation date', () => {
    const transactions: PortfolioTransactionSummary[] = [
      createTransaction({
        id: 'transaction-1',
        kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
        amount: '1000.00',
        executedAt: new Date('2025-12-01T00:00:00.000Z'),
      }),
    ];

    expect(
      calculatePortfolioAccountValuationTimeline(transactions, []),
    ).toEqual([]);
  });

  it('calculates whether one valuation date is complete or partial', () => {
    const positions: PortfolioPositionSummary[] = [
      createPosition({ id: 'position-1', label: 'Amundi MSCI World ETF' }),
      createPosition({ id: 'position-2', label: 'Bitcoin' }),
    ];
    const snapshots: PortfolioValuationSnapshotSummary[] = [
      createSnapshot({
        id: 'snapshot-1',
        portfolioPositionId: 'position-1',
        positionLabel: 'Amundi MSCI World ETF',
        valuedAt: new Date('2025-12-15T00:00:00.000Z'),
        value: '420.00',
      }),
      createSnapshot({
        id: 'snapshot-2',
        portfolioPositionId: 'position-1',
        positionLabel: 'Amundi MSCI World ETF',
        valuedAt: new Date('2025-12-31T00:00:00.000Z'),
        value: '450.00',
      }),
      createSnapshot({
        id: 'snapshot-3',
        portfolioPositionId: 'position-2',
        positionLabel: 'Bitcoin',
        valuedAt: new Date('2025-12-31T00:00:00.000Z'),
        value: '120.00',
      }),
    ];

    const coverageByDate = calculatePortfolioValuationDateCoverage(
      positions,
      snapshots,
    );

    expect(coverageByDate.get('2025-12-15')).toEqual({
      isComplete: false,
      totalPositionsCount: 2,
      valuedPositionsCount: 1,
    });
    expect(coverageByDate.get('2025-12-31')).toEqual({
      isComplete: true,
      totalPositionsCount: 2,
      valuedPositionsCount: 2,
    });
  });

  it('updates one existing valuation snapshot after validating ownership and value', async () => {
    const findAccessiblePortfolioValuationSnapshot = async (
      profileId: string,
      accountId: string,
      snapshotId: string,
    ) =>
      profileId === 'profile-1' &&
      accountId === 'account-1' &&
      snapshotId === 'snapshot-1'
        ? createSnapshot({
            id: 'snapshot-1',
            portfolioPositionId: 'position-1',
            positionLabel: 'Amundi MSCI World ETF',
            value: '500.00',
            valuedAt: new Date('2025-12-31T00:00:00.000Z'),
          })
        : null;
    const updatePersistedPortfolioValuationSnapshot = async (input: {
      accountId: string;
      portfolioPositionId: string;
      profileId: string;
      snapshotId: string;
      valuedAt: Date;
      value: string;
    }) => ({
      deletedSnapshotIds: [],
      snapshot: createSnapshot({
        id: input.snapshotId,
        portfolioPositionId: input.portfolioPositionId,
        positionLabel: 'Amundi MSCI World ETF',
        value: input.value,
        valuedAt: input.valuedAt,
      }),
    });

    await expect(
      updatePortfolioValuationSnapshot(
        findAccessiblePortfolioValuationSnapshot,
        updatePersistedPortfolioValuationSnapshot,
        {
          accountId: 'account-1',
          profileId: 'profile-1',
          snapshotId: 'snapshot-1',
          valuedAt: '2026-01-15',
          value: '650.25',
        },
      ),
    ).resolves.toMatchObject({
      ok: true,
      snapshot: {
        id: 'snapshot-1',
        portfolioPositionId: 'position-1',
        value: '650.25',
        valuedAt: new Date('2026-01-15T00:00:00.000Z'),
      },
    });
  });

  it('derives consolidated wealth history from carried account totals', () => {
    expect(
      calculatePortfolioWealthValuationTimeline([
        {
          accountId: 'account-1',
          accountKind: PORTFOLIO_ACCOUNT_KINDS.pea,
          accountName: 'PEA',
          timeline: [
            createAccountTimelinePoint({
              totalValue: '1200.00',
              valuedAt: new Date('2026-02-01T00:00:00.000Z'),
            }),
            createAccountTimelinePoint({
              totalValue: '1000.00',
              valuedAt: new Date('2026-01-01T00:00:00.000Z'),
            }),
          ],
        },
        {
          accountId: 'account-2',
          accountKind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
          accountName: 'Assurance vie',
          timeline: [
            createAccountTimelinePoint({
              totalValue: '500.00',
              valuedAt: new Date('2026-02-15T00:00:00.000Z'),
            }),
          ],
        },
      ]),
    ).toEqual([
      {
        accounts: [
          {
            accountId: 'account-2',
            accountKind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
            accountName: 'Assurance vie',
            balanceValueTotal: '0.00',
            cashBalance: '0.00',
            positionValueTotal: '0.00',
            supportValueTotal: '500.00',
            totalValue: '500.00',
            valuationFamily: 'SUPPORT',
          },
          {
            accountId: 'account-1',
            accountKind: PORTFOLIO_ACCOUNT_KINDS.pea,
            accountName: 'PEA',
            balanceValueTotal: '0.00',
            cashBalance: '0.00',
            positionValueTotal: '1200.00',
            supportValueTotal: '0.00',
            totalValue: '1200.00',
            valuationFamily: 'POSITION',
          },
        ],
        totalValue: '1700.00',
        valuedAt: new Date('2026-02-15T00:00:00.000Z'),
      },
      {
        accounts: [
          {
            accountId: 'account-1',
            accountKind: PORTFOLIO_ACCOUNT_KINDS.pea,
            accountName: 'PEA',
            balanceValueTotal: '0.00',
            cashBalance: '0.00',
            positionValueTotal: '1200.00',
            supportValueTotal: '0.00',
            totalValue: '1200.00',
            valuationFamily: 'POSITION',
          },
        ],
        totalValue: '1200.00',
        valuedAt: new Date('2026-02-01T00:00:00.000Z'),
      },
      {
        accounts: [
          {
            accountId: 'account-1',
            accountKind: PORTFOLIO_ACCOUNT_KINDS.pea,
            accountName: 'PEA',
            balanceValueTotal: '0.00',
            cashBalance: '0.00',
            positionValueTotal: '1000.00',
            supportValueTotal: '0.00',
            totalValue: '1000.00',
            valuationFamily: 'POSITION',
          },
        ],
        totalValue: '1000.00',
        valuedAt: new Date('2026-01-01T00:00:00.000Z'),
      },
    ]);
  });

  it('returns the latest consolidated wealth value as the current value', () => {
    expect(
      calculateCurrentPortfolioWealthValue([
        {
          accounts: [
            {
              accountId: 'account-1',
              accountKind: PORTFOLIO_ACCOUNT_KINDS.pea,
              accountName: 'PEA',
              balanceValueTotal: '0.00',
              cashBalance: '200.00',
              positionValueTotal: '1000.00',
              supportValueTotal: '0.00',
              totalValue: '1200.00',
              valuationFamily: 'POSITION',
            },
            {
              accountId: 'account-2',
              accountKind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
              accountName: 'Assurance-vie',
              cashBalance: '300.00',
              balanceValueTotal: '0.00',
              positionValueTotal: '0.00',
              supportValueTotal: '500.00',
              totalValue: '800.00',
              valuationFamily: 'SUPPORT',
            },
          ],
          totalValue: '2000.00',
          valuedAt: new Date('2026-05-01T00:00:00.000Z'),
        },
        {
          accounts: [
            {
              accountId: 'account-1',
              accountKind: PORTFOLIO_ACCOUNT_KINDS.pea,
              accountName: 'PEA',
              balanceValueTotal: '0.00',
              cashBalance: '100.00',
              positionValueTotal: '900.00',
              supportValueTotal: '0.00',
              totalValue: '1000.00',
              valuationFamily: 'POSITION',
            },
          ],
          totalValue: '1000.00',
          valuedAt: new Date('2026-04-01T00:00:00.000Z'),
        },
      ]),
    ).toEqual({
      balanceValueTotal: '0.00',
      cashBalance: '500.00',
      positionValueTotal: '1000.00',
      supportValueTotal: '500.00',
      totalValue: '2000.00',
      valuedAccountsCount: 2,
      valuedAt: new Date('2026-05-01T00:00:00.000Z'),
    });
  });

  it('classifies bank-savings valuations as balance instead of positions', () => {
    const timeline = calculatePortfolioWealthValuationTimeline([
      {
        accountId: 'account-pea',
        accountKind: PORTFOLIO_ACCOUNT_KINDS.pea,
        accountName: 'PEA',
        timeline: [
          createAccountTimelinePoint({
            totalValue: '1200.00',
            valuedAt: new Date('2026-05-01T00:00:00.000Z'),
          }),
        ],
      },
      {
        accountId: 'account-livret',
        accountKind: PORTFOLIO_ACCOUNT_KINDS.livretA,
        accountName: 'Livret A',
        timeline: [
          createAccountTimelinePoint({
            totalValue: '7000.00',
            valuedAt: new Date('2026-05-01T00:00:00.000Z'),
          }),
        ],
      },
    ]);

    expect(timeline[0]?.accounts).toEqual([
      {
        accountId: 'account-livret',
        accountKind: PORTFOLIO_ACCOUNT_KINDS.livretA,
        accountName: 'Livret A',
        balanceValueTotal: '7000.00',
        cashBalance: '0.00',
        positionValueTotal: '0.00',
        supportValueTotal: '0.00',
        totalValue: '7000.00',
        valuationFamily: 'BALANCE',
      },
      {
        accountId: 'account-pea',
        accountKind: PORTFOLIO_ACCOUNT_KINDS.pea,
        accountName: 'PEA',
        balanceValueTotal: '0.00',
        cashBalance: '0.00',
        positionValueTotal: '1200.00',
        supportValueTotal: '0.00',
        totalValue: '1200.00',
        valuationFamily: 'POSITION',
      },
    ]);
    expect(calculateCurrentPortfolioWealthValue(timeline)).toMatchObject({
      balanceValueTotal: '7000.00',
      positionValueTotal: '1200.00',
      supportValueTotal: '0.00',
      totalValue: '8200.00',
    });
  });

  it('returns no current value when no consolidated valuation exists', () => {
    expect(calculateCurrentPortfolioWealthValue([])).toBeNull();
  });
});

function createAccountTimelinePoint(overrides: {
  totalValue: string;
  valuedAt: Date;
}) {
  return {
    cashBalance: '0.00',
    positionValueTotal: overrides.totalValue,
    positions: [],
    totalValue: overrides.totalValue,
    valuationCoverage: {
      isComplete: true,
      totalPositionsCount: 1,
      valuedPositionsCount: 1,
    },
    valuedAt: overrides.valuedAt,
  };
}
