import { describe, expect, it, jest, beforeEach } from '@jest/globals';
import { render } from '@testing-library/react';
import type React from 'react';

const getAuthenticatedAppUserMock = jest.fn<() => Promise<unknown>>();
const getCurrentProfileMock = jest.fn<() => Promise<unknown>>();
const listPrismaActivePortfolioAccountsByProfileIdMock =
  jest.fn<(profileId: string) => Promise<unknown[]>>();
const listPrismaPortfolioPositionsByProfileIdMock =
  jest.fn<(profileId: string) => Promise<unknown[]>>();
const listPrismaPortfolioCalculationTransactionsByProfileIdMock =
  jest.fn<(profileId: string) => Promise<unknown[]>>();
const listPrismaPortfolioDashboardTransactionAggregatesByProfileIdMock =
  jest.fn<(profileId: string) => Promise<unknown[]>>();
const listPrismaPortfolioCalculationValuationSnapshotsByProfileIdMock =
  jest.fn<(profileId: string) => Promise<unknown[]>>();
const listPrismaLatestActivePortfolioPositionValuationsByProfileIdMock =
  jest.fn<(profileId: string) => Promise<unknown[]>>();
const listPrismaPortfolioTaxLotsByProfileIdMock =
  jest.fn<(profileId: string) => Promise<unknown[]>>();
const calculatePortfolioAccountValuationTimelineMock = jest.fn();
const calculatePortfolioWealthValuationTimelineMock = jest.fn();
const calculateCurrentPortfolioWealthValueMock = jest.fn();
const calculatePortfolioAnnualPerformanceMock = jest.fn();
const selectPortfolioAnnualPerformanceInputMock = jest.fn<
  (
    timeline: unknown[],
    transactions: unknown[],
  ) => {
    timeline: unknown[];
    transactions: unknown[];
  }
>();
const calculatePortfolioInvestmentValueTimelineMock = jest.fn();
const calculatePortfolioUnrealizedGainLossMock = jest.fn();
const mockIncomeAndFeesCard = jest.fn<(props: unknown) => null>(() => null);
const mockNetCashContributionsCard = jest.fn<(props: unknown) => null>(
  () => null,
);
const mockCurrentWealthCard = jest.fn<(props: unknown) => null>(() => null);
const mockAfterTaxWealthCard = jest.fn<(props: unknown) => null>(() => null);
const mockCashBalanceCard = jest.fn<(props: unknown) => null>(() => null);
const mockUnrealizedGainLossCard = jest.fn<(props: unknown) => null>(
  () => null,
);
const mockDashboardKpiDetailsCard = jest.fn<(props: unknown) => null>(
  () => null,
);
const mockAnnualPerformanceSection = jest.fn<(props: unknown) => null>(
  () => null,
);

jest.mock('next/navigation', () => ({
  redirect: jest.fn(),
}));

jest.mock('@/components/app/app-page', () => ({
  AppPage: ({ children }: { children: React.ReactNode }) => (
    <main>{children}</main>
  ),
}));

jest.mock('@/components/app/app-shell', () => ({
  AppShell: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

jest.mock('@/components/portfolio/annual-performance-section', () => ({
  AnnualPerformanceSection: mockAnnualPerformanceSection,
}));

jest.mock('@/components/ui/action', () => ({
  ActionArrowLink: ({ children }: { children: React.ReactNode }) => (
    <a>{children}</a>
  ),
}));

jest.mock('@/components/ui/card', () => ({
  Card: ({ children }: { children: React.ReactNode }) => (
    <section>{children}</section>
  ),
  CardDescription: ({ children }: { children: React.ReactNode }) => (
    <p>{children}</p>
  ),
  CardTitle: ({ children }: { children: React.ReactNode }) => (
    <h2>{children}</h2>
  ),
}));

jest.mock('@/components/ui/card-label', () => ({
  CardLabel: ({ children }: { children: React.ReactNode }) => <p>{children}</p>,
}));

jest.mock('@/lib/auth/app-shell-runtime', () => ({
  getAuthenticatedAppUser: getAuthenticatedAppUserMock,
}));

jest.mock('@/lib/auth/profile-runtime', () => ({
  getCurrentProfile: getCurrentProfileMock,
}));

jest.mock('@/lib/portfolio/portfolio-account-repository', () => ({
  listPrismaActivePortfolioAccountsByProfileId:
    listPrismaActivePortfolioAccountsByProfileIdMock,
}));

jest.mock('@/lib/portfolio/portfolio-annual-performance', () => ({
  calculatePortfolioAnnualPerformance: calculatePortfolioAnnualPerformanceMock,
  selectPortfolioAnnualPerformanceInput:
    selectPortfolioAnnualPerformanceInputMock,
}));

jest.mock('@/lib/portfolio/portfolio-position-repository', () => ({
  listPrismaPortfolioPositionsByProfileId:
    listPrismaPortfolioPositionsByProfileIdMock,
}));

jest.mock('@/lib/portfolio/portfolio-transaction-repository', () => ({
  listPrismaPortfolioDashboardTransactionAggregatesByProfileId:
    listPrismaPortfolioDashboardTransactionAggregatesByProfileIdMock,
  listPrismaPortfolioCalculationTransactionsByProfileId:
    listPrismaPortfolioCalculationTransactionsByProfileIdMock,
}));

jest.mock('@/lib/portfolio/portfolio-valuation-repository', () => ({
  listPrismaLatestActivePortfolioPositionValuationsByProfileId:
    listPrismaLatestActivePortfolioPositionValuationsByProfileIdMock,
  listPrismaPortfolioCalculationValuationSnapshotsByProfileId:
    listPrismaPortfolioCalculationValuationSnapshotsByProfileIdMock,
}));

jest.mock('@/lib/portfolio/tax/lots/portfolio-tax-lot-repository', () => ({
  listPrismaPortfolioTaxLotsByProfileId:
    listPrismaPortfolioTaxLotsByProfileIdMock,
}));

jest.mock('@/lib/portfolio/portfolio-performance', () => ({
  calculatePortfolioInvestmentValueTimeline:
    calculatePortfolioInvestmentValueTimelineMock,
  calculatePortfolioUnrealizedGainLoss:
    calculatePortfolioUnrealizedGainLossMock,
}));

jest.mock('@/lib/portfolio/portfolio-valuations', () => ({
  calculateCurrentPortfolioWealthValue:
    calculateCurrentPortfolioWealthValueMock,
  calculatePortfolioAccountValuationTimeline:
    calculatePortfolioAccountValuationTimelineMock,
  calculatePortfolioWealthValuationTimeline:
    calculatePortfolioWealthValuationTimelineMock,
}));

jest.mock('./_components/account-allocation-card', () => ({
  AccountAllocationCard: () => null,
}));

jest.mock('./_components/account-type-allocation-card', () => ({
  AccountTypeAllocationCard: () => null,
}));

jest.mock('./_components/asset-type-allocation-card', () => ({
  AssetTypeAllocationCard: () => null,
}));

jest.mock('./_components/current-wealth-card', () => ({
  AfterTaxWealthCard: mockAfterTaxWealthCard,
  CashBalanceCard: mockCashBalanceCard,
  CurrentWealthCard: mockCurrentWealthCard,
}));

jest.mock('./_components/income-and-fees-card', () => ({
  IncomeAndFeesCard: mockIncomeAndFeesCard,
}));

jest.mock('./_components/dashboard-kpi-details-card', () => ({
  DashboardKpiDetailsCard: mockDashboardKpiDetailsCard,
}));

jest.mock('./_components/investment-value-chart', () => ({
  InvestmentValueChart: () => null,
}));

jest.mock('./_components/net-cash-contributions-card', () => ({
  NetCashContributionsCard: mockNetCashContributionsCard,
}));

jest.mock('./_components/unrealized-gain-loss-card', () => ({
  UnrealizedGainLossCard: mockUnrealizedGainLossCard,
}));

jest.mock('./_components/wealth-evolution-chart', () => ({
  WealthEvolutionChart: () => null,
}));

describe('DashboardPage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getAuthenticatedAppUserMock.mockResolvedValue({
      email: 'owner@example.com',
    });
    getCurrentProfileMock.mockResolvedValue({
      profile: { id: 'profile-1' },
    });
    calculatePortfolioAccountValuationTimelineMock.mockReturnValue([]);
    calculatePortfolioWealthValuationTimelineMock.mockReturnValue([]);
    calculateCurrentPortfolioWealthValueMock.mockReturnValue(null);
    calculatePortfolioAnnualPerformanceMock.mockReturnValue([]);
    selectPortfolioAnnualPerformanceInputMock.mockImplementation(
      (timeline, transactions) => ({ timeline, transactions }),
    );
    calculatePortfolioInvestmentValueTimelineMock.mockReturnValue([]);
    calculatePortfolioUnrealizedGainLossMock.mockReturnValue(null);
    listPrismaPortfolioDashboardTransactionAggregatesByProfileIdMock.mockResolvedValue(
      [],
    );
    listPrismaLatestActivePortfolioPositionValuationsByProfileIdMock.mockResolvedValue(
      [],
    );
    listPrismaPortfolioTaxLotsByProfileIdMock.mockResolvedValue([]);
  });

  it('loads dashboard portfolio data with profile-wide repository calls', async () => {
    listPrismaActivePortfolioAccountsByProfileIdMock.mockResolvedValue([
      {
        id: 'account-1',
        kind: 'PEA',
        name: 'PEA',
      },
      {
        id: 'account-2',
        kind: 'BROKERAGE',
        name: 'CTO',
      },
      {
        id: 'account-3',
        kind: 'LIFE_INSURANCE',
        name: 'Assurance-vie',
      },
    ]);
    const position = {
      id: 'position-1',
      isArchived: false,
      portfolioAccountId: 'account-1',
    };
    const archivedPosition = {
      id: 'position-archived',
      isArchived: true,
      portfolioAccountId: 'account-1',
    };
    const transaction = {
      id: 'transaction-1',
      portfolioAccountId: 'account-2',
    };
    const snapshot = {
      id: 'snapshot-1',
      portfolioPositionId: 'position-1',
      portfolioAccountId: 'account-1',
    };
    const archivedSnapshot = {
      id: 'snapshot-archived',
      portfolioPositionId: 'position-archived',
      portfolioAccountId: 'account-1',
    };
    listPrismaPortfolioPositionsByProfileIdMock.mockResolvedValue([
      position,
      archivedPosition,
    ]);
    listPrismaPortfolioCalculationTransactionsByProfileIdMock.mockResolvedValue(
      [
        transaction,
        {
          id: 'transaction-2',
          portfolioAccountId: 'account-3',
        },
      ],
    );
    listPrismaPortfolioCalculationValuationSnapshotsByProfileIdMock.mockResolvedValue(
      [snapshot, archivedSnapshot],
    );
    listPrismaPortfolioDashboardTransactionAggregatesByProfileIdMock.mockResolvedValue(
      [
        {
          accountId: 'account-2',
          cashBalance: '0.00',
          couponsTotal: '0.00',
          distributionsTotal: '0.00',
          dividendsTotal: '30.00',
          feesTotal: '0.00',
          incomeTotal: '30.00',
          netCashContributions: '1250.00',
          otherIncomeTotal: '0.00',
        },
        {
          accountId: 'account-3',
          cashBalance: '0.00',
          couponsTotal: '0.00',
          distributionsTotal: '0.00',
          dividendsTotal: '0.00',
          feesTotal: '0.00',
          incomeTotal: '75.00',
          netCashContributions: '-300.00',
          otherIncomeTotal: '75.00',
        },
      ],
    );
    calculatePortfolioUnrealizedGainLossMock
      .mockReturnValueOnce({
        amount: '200.00',
        costBasisTotal: '1000.00',
        currentValueTotal: '1200.00',
        excludedCashAccountNames: [],
        excludedCashValueTotal: '0.00',
        excludedUnmeasurablePositions: [],
        excludedUnmeasurablePositionsCount: 0,
        excludedUnmeasurableValueTotal: '0.00',
        rate: 0.2,
      })
      .mockReturnValueOnce(null)
      .mockReturnValueOnce({
        amount: '200.00',
        costBasisTotal: '1000.00',
        currentValueTotal: '1200.00',
        excludedCashAccountNames: [],
        excludedCashValueTotal: '0.00',
        excludedUnmeasurablePositions: [],
        excludedUnmeasurablePositionsCount: 0,
        excludedUnmeasurableValueTotal: '0.00',
        rate: 0.2,
      })
      .mockReturnValueOnce({
        amount: '-350.00',
        costBasisTotal: '1000.00',
        currentValueTotal: '650.00',
        excludedCashAccountNames: [],
        excludedCashValueTotal: '0.00',
        excludedUnmeasurablePositions: [],
        excludedUnmeasurablePositionsCount: 0,
        excludedUnmeasurableValueTotal: '0.00',
        rate: -0.35,
      });

    const { default: DashboardPage } = await import('./page');

    const { container } = render(await DashboardPage());

    const kpiStrip = container.querySelector(
      'section.grid.overflow-hidden.border.border-border.bg-card.md\\:grid-cols-2.xl\\:grid-cols-4',
    );

    expect(
      listPrismaActivePortfolioAccountsByProfileIdMock,
    ).toHaveBeenCalledWith('profile-1');
    expect(kpiStrip?.classList.contains('rounded-[1.5rem]')).toBe(true);
    expect(listPrismaPortfolioPositionsByProfileIdMock).toHaveBeenCalledWith(
      'profile-1',
    );
    expect(
      listPrismaPortfolioCalculationTransactionsByProfileIdMock,
    ).toHaveBeenCalledWith('profile-1');
    expect(
      listPrismaPortfolioDashboardTransactionAggregatesByProfileIdMock,
    ).toHaveBeenCalledWith('profile-1');
    expect(
      listPrismaPortfolioCalculationValuationSnapshotsByProfileIdMock,
    ).toHaveBeenCalledWith('profile-1');
    expect(
      listPrismaLatestActivePortfolioPositionValuationsByProfileIdMock,
    ).toHaveBeenCalledWith('profile-1');
    expect(listPrismaPortfolioTaxLotsByProfileIdMock).toHaveBeenCalledWith(
      'profile-1',
    );
    expect(
      calculatePortfolioAccountValuationTimelineMock,
    ).toHaveBeenNthCalledWith(1, [], [snapshot], [position], 'PEA', {
      includeValuationCoverage: false,
    });
    expect(
      calculatePortfolioAccountValuationTimelineMock,
    ).toHaveBeenNthCalledWith(2, [transaction], [], [], 'BROKERAGE', {
      includeValuationCoverage: false,
    });
    expect(calculatePortfolioWealthValuationTimelineMock).toHaveBeenCalledWith([
      expect.objectContaining({
        accountId: 'account-1',
        accountKind: 'PEA',
        accountName: 'PEA',
      }),
      expect.objectContaining({
        accountId: 'account-2',
        accountKind: 'BROKERAGE',
        accountName: 'CTO',
      }),
      expect.objectContaining({
        accountId: 'account-3',
        accountKind: 'LIFE_INSURANCE',
        accountName: 'Assurance-vie',
      }),
    ]);
    expect(calculatePortfolioInvestmentValueTimelineMock).toHaveBeenCalledWith(
      [
        {
          accountName: 'PEA',
          accountKind: 'PEA',
          positions: [position],
          transactions: [],
          valuationSnapshots: [snapshot],
        },
        {
          accountName: 'CTO',
          accountKind: 'BROKERAGE',
          positions: [],
          transactions: [transaction],
          valuationSnapshots: [],
        },
        {
          accountName: 'Assurance-vie',
          accountKind: 'LIFE_INSURANCE',
          positions: [],
          transactions: [
            {
              id: 'transaction-2',
              portfolioAccountId: 'account-3',
            },
          ],
          valuationSnapshots: [],
        },
      ],
      { maxTimelinePoints: 18 },
    );
    expect(calculatePortfolioAnnualPerformanceMock).toHaveBeenCalledWith(
      [],
      [
        transaction,
        {
          id: 'transaction-2',
          portfolioAccountId: 'account-3',
        },
      ],
      { scope: 'portfolio' },
    );
    expect(mockAnnualPerformanceSection.mock.calls[0]?.[0]).toEqual(
      expect.objectContaining({
        currency: 'EUR',
        rows: [],
        scope: 'portfolio',
      }),
    );
    expect(mockNetCashContributionsCard.mock.calls[0]?.[0]).toEqual(
      expect.objectContaining({
        breakdownRows: [
          {
            accountId: 'account-2',
            accountName: 'CTO',
            secondaryLabel: 'CTO',
            value: '1250.00',
          },
          {
            accountId: 'account-3',
            accountName: 'Assurance-vie',
            secondaryLabel: 'Assurance-vie',
            value: '-300.00',
          },
        ],
      }),
    );
    expect(mockIncomeAndFeesCard.mock.calls[0]?.[0]).toEqual(
      expect.objectContaining({
        breakdownRows: [
          {
            accountId: 'account-3',
            accountName: 'Assurance-vie',
            secondaryLabel: 'Assurance-vie',
            value: '75.00',
          },
          {
            accountId: 'account-2',
            accountName: 'CTO',
            secondaryLabel: 'CTO',
            value: '30.00',
          },
        ],
      }),
    );
    expect(mockAfterTaxWealthCard.mock.calls[0]?.[0]).toEqual(
      expect.objectContaining({
        estimatedAt: expect.any(Date),
      }),
    );
    expect(mockUnrealizedGainLossCard.mock.calls[0]?.[0]).toEqual(
      expect.objectContaining({
        breakdownRows: [
          {
            accountId: 'account-3',
            accountName: 'Assurance-vie',
            afterTaxGainCents: -35000,
            grossValue: '-350.00',
            secondaryLabel: 'Assurance-vie',
            status: 'estimated',
          },
          {
            accountId: 'account-2',
            accountName: 'CTO',
            afterTaxGainCents: 13720,
            grossValue: '200.00',
            secondaryLabel: 'CTO',
            status: 'estimated',
          },
        ],
      }),
    );
    expect(mockDashboardKpiDetailsCard.mock.calls[0]?.[0]).toEqual(
      expect.objectContaining({
        unrealizedGainLossBreakdown: [
          {
            accountId: 'account-3',
            accountName: 'Assurance-vie',
            afterTaxGainCents: -35000,
            grossValue: '-350.00',
            secondaryLabel: 'Assurance-vie',
            status: 'estimated',
          },
          {
            accountId: 'account-2',
            accountName: 'CTO',
            afterTaxGainCents: 13720,
            grossValue: '200.00',
            secondaryLabel: 'CTO',
            status: 'estimated',
          },
        ],
      }),
    );
    expect(
      (
        mockUnrealizedGainLossCard.mock.calls[0]?.[0] as {
          estimatedAt?: Date;
        }
      ).estimatedAt,
    ).toBe(
      (
        mockAfterTaxWealthCard.mock.calls[0]?.[0] as {
          estimatedAt?: Date;
        }
      ).estimatedAt,
    );
  });

  it('allocates profile capital-loss carryforwards once across dashboard CTO estimates', async () => {
    getCurrentProfileMock.mockResolvedValue({
      profile: {
        id: 'profile-1',
        taxCapitalLossCarryforwardAmount: null,
        taxCapitalLossCarryforwards: [
          { amount: '100.00', notes: null, taxYear: 2024 },
          { amount: '200.00', notes: null, taxYear: 2025 },
        ],
        taxCapitalLossCarryforwardTaxYear: null,
      },
    });
    listPrismaActivePortfolioAccountsByProfileIdMock.mockResolvedValue([
      createBrokerageAccount('brokerage-1', 'CTO 1'),
      createBrokerageAccount('brokerage-2', 'CTO 2'),
    ]);
    listPrismaPortfolioPositionsByProfileIdMock.mockResolvedValue([
      createPosition('position-1', 'brokerage-1'),
      createPosition('position-2', 'brokerage-2'),
    ]);
    listPrismaPortfolioCalculationTransactionsByProfileIdMock.mockResolvedValue(
      [
        createBuyTransaction('transaction-1', 'brokerage-1', 'position-1'),
        createBuyTransaction('transaction-2', 'brokerage-2', 'position-2'),
      ],
    );
    listPrismaPortfolioCalculationValuationSnapshotsByProfileIdMock.mockResolvedValue(
      [
        createSnapshot('snapshot-1', 'position-1', 'brokerage-1'),
        createSnapshot('snapshot-2', 'position-2', 'brokerage-2'),
      ],
    );
    listPrismaLatestActivePortfolioPositionValuationsByProfileIdMock.mockResolvedValue(
      [
        createLatestValuation('position-1'),
        createLatestValuation('position-2'),
      ],
    );
    calculatePortfolioWealthValuationTimelineMock.mockReturnValue([
      {
        accounts: [
          {
            accountId: 'brokerage-1',
            totalValue: '1500.00',
          },
          {
            accountId: 'brokerage-2',
            totalValue: '1500.00',
          },
        ],
      },
    ]);
    calculatePortfolioUnrealizedGainLossMock
      .mockReturnValueOnce({
        amount: '1000.00',
        costBasisTotal: '2000.00',
        currentValueTotal: '3000.00',
        excludedCashAccountNames: [],
        excludedCashValueTotal: '0.00',
        excludedUnmeasurablePositions: [],
        excludedUnmeasurablePositionsCount: 0,
        excludedUnmeasurableValueTotal: '0.00',
        rate: 0.5,
      })
      .mockReturnValueOnce({
        amount: '500.00',
        costBasisTotal: '1000.00',
        currentValueTotal: '1500.00',
        excludedCashAccountNames: [],
        excludedCashValueTotal: '0.00',
        excludedUnmeasurablePositions: [],
        excludedUnmeasurablePositionsCount: 0,
        excludedUnmeasurableValueTotal: '0.00',
        rate: 0.5,
      })
      .mockReturnValueOnce({
        amount: '500.00',
        costBasisTotal: '1000.00',
        currentValueTotal: '1500.00',
        excludedCashAccountNames: [],
        excludedCashValueTotal: '0.00',
        excludedUnmeasurablePositions: [],
        excludedUnmeasurablePositionsCount: 0,
        excludedUnmeasurableValueTotal: '0.00',
        rate: 0.5,
      });

    const { default: DashboardPage } = await import('./page');

    render(await DashboardPage());

    expect(mockAfterTaxWealthCard.mock.calls[0]?.[0]).toEqual(
      expect.objectContaining({
        taxEstimateSummary: expect.objectContaining({
          accountEstimates: expect.arrayContaining([
            expect.objectContaining({
              warnings: expect.arrayContaining([
                expect.stringContaining('100.00 € imputés 2024'),
              ]),
            }),
          ]),
          estimatedAfterTaxValueForEstimableAccountsCents: 278020,
        }),
      }),
    );
    expect(mockUnrealizedGainLossCard.mock.calls[0]?.[0]).toEqual(
      expect.objectContaining({
        taxEstimateSummary: expect.objectContaining({
          accountEstimates: expect.arrayContaining([
            expect.objectContaining({
              warnings: expect.arrayContaining([
                expect.stringContaining('100.00 € imputés 2024'),
              ]),
            }),
          ]),
        }),
      }),
    );
  });

  it('ignores expired profile capital-loss carryforwards on dashboard CTO estimates', async () => {
    getCurrentProfileMock.mockResolvedValue({
      profile: {
        id: 'profile-1',
        taxCapitalLossCarryforwardAmount: '300.00',
        taxCapitalLossCarryforwardTaxYear: 2015,
      },
    });
    listPrismaActivePortfolioAccountsByProfileIdMock.mockResolvedValue([
      createBrokerageAccount('brokerage-1', 'CTO 1'),
      createBrokerageAccount('brokerage-2', 'CTO 2'),
    ]);
    listPrismaPortfolioPositionsByProfileIdMock.mockResolvedValue([
      createPosition('position-1', 'brokerage-1'),
      createPosition('position-2', 'brokerage-2'),
    ]);
    listPrismaPortfolioCalculationTransactionsByProfileIdMock.mockResolvedValue(
      [
        createBuyTransaction('transaction-1', 'brokerage-1', 'position-1'),
        createBuyTransaction('transaction-2', 'brokerage-2', 'position-2'),
      ],
    );
    listPrismaPortfolioCalculationValuationSnapshotsByProfileIdMock.mockResolvedValue(
      [
        createSnapshot('snapshot-1', 'position-1', 'brokerage-1'),
        createSnapshot('snapshot-2', 'position-2', 'brokerage-2'),
      ],
    );
    listPrismaLatestActivePortfolioPositionValuationsByProfileIdMock.mockResolvedValue(
      [
        createLatestValuation('position-1'),
        createLatestValuation('position-2'),
      ],
    );
    calculatePortfolioWealthValuationTimelineMock.mockReturnValue([
      {
        accounts: [
          {
            accountId: 'brokerage-1',
            totalValue: '1500.00',
          },
          {
            accountId: 'brokerage-2',
            totalValue: '1500.00',
          },
        ],
      },
    ]);
    calculatePortfolioUnrealizedGainLossMock
      .mockReturnValueOnce({
        amount: '1000.00',
        costBasisTotal: '2000.00',
        currentValueTotal: '3000.00',
        excludedCashAccountNames: [],
        excludedCashValueTotal: '0.00',
        excludedUnmeasurablePositions: [],
        excludedUnmeasurablePositionsCount: 0,
        excludedUnmeasurableValueTotal: '0.00',
        rate: 0.5,
      })
      .mockReturnValueOnce({
        amount: '500.00',
        costBasisTotal: '1000.00',
        currentValueTotal: '1500.00',
        excludedCashAccountNames: [],
        excludedCashValueTotal: '0.00',
        excludedUnmeasurablePositions: [],
        excludedUnmeasurablePositionsCount: 0,
        excludedUnmeasurableValueTotal: '0.00',
        rate: 0.5,
      })
      .mockReturnValueOnce({
        amount: '500.00',
        costBasisTotal: '1000.00',
        currentValueTotal: '1500.00',
        excludedCashAccountNames: [],
        excludedCashValueTotal: '0.00',
        excludedUnmeasurablePositions: [],
        excludedUnmeasurablePositionsCount: 0,
        excludedUnmeasurableValueTotal: '0.00',
        rate: 0.5,
      });

    const { default: DashboardPage } = await import('./page');

    render(await DashboardPage());

    expect(mockAfterTaxWealthCard.mock.calls[0]?.[0]).toEqual(
      expect.objectContaining({
        taxEstimateSummary: expect.objectContaining({
          estimatedAfterTaxValueForEstimableAccountsCents: 268600,
        }),
      }),
    );
    expect(mockUnrealizedGainLossCard.mock.calls[0]?.[0]).toEqual(
      expect.objectContaining({
        taxEstimateSummary: expect.objectContaining({
          afterTaxGainForEstimableAccountsCents: 68600,
        }),
      }),
    );
  });
});

function createBrokerageAccount(id: string, name: string) {
  return {
    id,
    kind: 'BROKERAGE',
    name,
    openedAt: new Date('2020-01-01T00:00:00.000Z'),
  };
}

function createPosition(id: string, portfolioAccountId: string) {
  return {
    id,
    assetType: 'STOCK',
    isArchived: false,
    portfolioAccountId,
  };
}

function createBuyTransaction(
  id: string,
  portfolioAccountId: string,
  portfolioPositionId: string,
) {
  return {
    id,
    amount: '1000.00',
    createdAt: new Date('2024-01-01T00:00:00.000Z'),
    executedAt: new Date('2024-01-01T00:00:00.000Z'),
    kind: 'BUY',
    portfolioAccountId,
    portfolioPositionId,
    quantity: '10.00000000',
  };
}

function createSnapshot(
  id: string,
  portfolioPositionId: string,
  portfolioAccountId: string,
) {
  return {
    id,
    portfolioAccountId,
    portfolioPositionId,
    value: '1500.00',
    valuedAt: new Date('2026-02-01T00:00:00.000Z'),
  };
}

function createLatestValuation(portfolioPositionId: string) {
  return {
    portfolioPositionId,
    value: '1500.00',
    valuedAt: new Date('2026-02-01T00:00:00.000Z'),
  };
}
