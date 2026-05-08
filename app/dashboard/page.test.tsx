import { describe, expect, it, jest, beforeEach } from '@jest/globals';
import type React from 'react';

const getAuthenticatedAppUserMock = jest.fn<() => Promise<unknown>>();
const getCurrentProfileMock = jest.fn<() => Promise<unknown>>();
const listPrismaActivePortfolioAccountsByProfileIdMock =
  jest.fn<(profileId: string) => Promise<unknown[]>>();
const listPrismaPortfolioPositionsByProfileIdMock =
  jest.fn<(profileId: string) => Promise<unknown[]>>();
const listPrismaPortfolioTransactionsByProfileIdMock =
  jest.fn<(profileId: string) => Promise<unknown[]>>();
const listPrismaPortfolioValuationSnapshotsByProfileIdMock =
  jest.fn<(profileId: string) => Promise<unknown[]>>();
const calculatePortfolioAccountValuationTimelineMock = jest.fn();
const calculatePortfolioWealthValuationTimelineMock = jest.fn();
const calculateCurrentPortfolioWealthValueMock = jest.fn();
const calculatePortfolioUnrealizedGainLossMock = jest.fn();
const calculatePortfolioNetCashContributionsMock = jest.fn();
const calculatePortfolioIncomeAndFeesMock = jest.fn();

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

jest.mock('@/lib/portfolio/portfolio-position-repository', () => ({
  listPrismaPortfolioPositionsByProfileId:
    listPrismaPortfolioPositionsByProfileIdMock,
}));

jest.mock('@/lib/portfolio/portfolio-transaction-repository', () => ({
  listPrismaPortfolioTransactionsByProfileId:
    listPrismaPortfolioTransactionsByProfileIdMock,
}));

jest.mock('@/lib/portfolio/portfolio-valuation-repository', () => ({
  listPrismaPortfolioValuationSnapshotsByProfileId:
    listPrismaPortfolioValuationSnapshotsByProfileIdMock,
}));

jest.mock('@/lib/portfolio/portfolio-performance', () => ({
  calculatePortfolioUnrealizedGainLoss:
    calculatePortfolioUnrealizedGainLossMock,
}));

jest.mock('@/lib/portfolio/portfolio-transactions', () => ({
  calculatePortfolioIncomeAndFees: calculatePortfolioIncomeAndFeesMock,
  calculatePortfolioNetCashContributions:
    calculatePortfolioNetCashContributionsMock,
}));

jest.mock('@/lib/portfolio/portfolio-valuations', () => ({
  calculateCurrentPortfolioWealthValue:
    calculateCurrentPortfolioWealthValueMock,
  calculatePortfolioAccountValuationTimeline:
    calculatePortfolioAccountValuationTimelineMock,
  calculatePortfolioWealthValuationTimeline:
    calculatePortfolioWealthValuationTimelineMock,
}));

jest.mock('./account-allocation-card', () => ({
  AccountAllocationCard: () => null,
}));

jest.mock('./current-wealth-card', () => ({
  CurrentWealthCard: () => null,
}));

jest.mock('./income-and-fees-card', () => ({
  IncomeAndFeesCard: () => null,
}));

jest.mock('./net-cash-contributions-card', () => ({
  NetCashContributionsCard: () => null,
}));

jest.mock('./unrealized-gain-loss-card', () => ({
  UnrealizedGainLossCard: () => null,
}));

jest.mock('./wealth-evolution-chart', () => ({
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
    calculatePortfolioUnrealizedGainLossMock.mockReturnValue(null);
    calculatePortfolioNetCashContributionsMock.mockReturnValue('0.00');
    calculatePortfolioIncomeAndFeesMock.mockReturnValue({
      couponsTotal: '0.00',
      distributionsTotal: '0.00',
      dividendsTotal: '0.00',
      feesTotal: '0.00',
      incomeTotal: '0.00',
      otherIncomeTotal: '0.00',
    });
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
    listPrismaPortfolioTransactionsByProfileIdMock.mockResolvedValue([
      transaction,
    ]);
    listPrismaPortfolioValuationSnapshotsByProfileIdMock.mockResolvedValue([
      snapshot,
      archivedSnapshot,
    ]);

    const { default: DashboardPage } = await import('./page');

    await DashboardPage();

    expect(
      listPrismaActivePortfolioAccountsByProfileIdMock,
    ).toHaveBeenCalledWith('profile-1');
    expect(listPrismaPortfolioPositionsByProfileIdMock).toHaveBeenCalledWith(
      'profile-1',
    );
    expect(listPrismaPortfolioTransactionsByProfileIdMock).toHaveBeenCalledWith(
      'profile-1',
    );
    expect(
      listPrismaPortfolioValuationSnapshotsByProfileIdMock,
    ).toHaveBeenCalledWith('profile-1');
    expect(
      calculatePortfolioAccountValuationTimelineMock,
    ).toHaveBeenNthCalledWith(1, [], [snapshot], [position]);
    expect(
      calculatePortfolioAccountValuationTimelineMock,
    ).toHaveBeenNthCalledWith(2, [transaction], [], []);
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
    ]);
  });
});
