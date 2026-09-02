import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { ReactElement, ReactNode } from 'react';

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';

const getAuthenticatedAppUserMock = jest.fn<() => Promise<unknown>>();
const getCurrentProfileMock = jest.fn<() => Promise<unknown>>();
const getProfileBillingUsageMock = jest.fn<() => Promise<unknown>>();
const findAccountMock = jest.fn<() => Promise<unknown>>();
const findAccountAggregateMock = jest.fn<() => Promise<unknown>>();
const listAccountTimelineMock = jest.fn<() => Promise<unknown[]>>();
const listCorporateActionsMock = jest.fn<() => Promise<unknown[]>>();
const listPositionsMock = jest.fn<() => Promise<unknown[]>>();
const getPositionFreshnessMock = jest.fn<() => Promise<unknown>>();
const listOnboardingTransactionsMock = jest.fn<() => Promise<unknown[]>>();
const listCalculationTransactionsMock = jest.fn<() => Promise<unknown[]>>();
const getTransactionPresenceMock = jest.fn<() => Promise<unknown>>();
const getTransactionFreshnessMock = jest.fn<() => Promise<unknown>>();
const listTransactionFiltersMock = jest.fn<() => Promise<unknown[]>>();
const listTransactionPageMock = jest.fn<() => Promise<unknown>>();
const listTaxLotsMock = jest.fn<() => Promise<unknown[]>>();
const getValuationPresenceMock = jest.fn<() => Promise<unknown>>();
const getValuationFreshnessMock = jest.fn<() => Promise<unknown>>();
const listCalculationValuationsMock = jest.fn<() => Promise<unknown[]>>();
const listLatestPositionValuationsMock = jest.fn<() => Promise<unknown[]>>();
const listValuationFiltersMock = jest.fn<() => Promise<unknown[]>>();
const listValuationPageMock = jest.fn<() => Promise<unknown>>();

jest.mock('next/navigation', () => ({
  notFound: jest.fn(),
  redirect: jest.fn(),
}));

jest.mock('@/components/app/app-page', () => ({
  AppPage: ({ children }: { children: ReactNode }) => children,
}));

jest.mock('@/components/app/app-shell', () => ({
  AppShell: ({ children }: { children: ReactNode }) => children,
}));

jest.mock('@/lib/auth/app-shell-runtime', () => ({
  getAuthenticatedAppUser: getAuthenticatedAppUserMock,
}));

jest.mock('@/lib/auth/profile-runtime', () => ({
  getCurrentProfile: getCurrentProfileMock,
}));

jest.mock('@/lib/billing/billing-usage', () => ({
  getProfileBillingUsage: getProfileBillingUsageMock,
}));

jest.mock('@/lib/portfolio/portfolio-account-repository', () => ({
  countPrismaPortfolioAccountDeletionBlockingData: jest.fn(async () => 0),
  findPrismaEarliestPortfolioAccountHistoricalDataDate: jest.fn(
    async () => null,
  ),
  findPrismaPortfolioAccountByIdForProfileIncludingArchived: findAccountMock,
}));

jest.mock('@/lib/portfolio/portfolio-analytics-aggregate-repository', () => ({
  findUsablePrismaPortfolioAccountAnalyticsAggregate: findAccountAggregateMock,
}));

jest.mock(
  '@/lib/portfolio/portfolio-analytics-timeline-aggregate-repository',
  () => ({
    listUsablePrismaPortfolioAccountTimelineAggregate: listAccountTimelineMock,
  }),
);

jest.mock('@/lib/portfolio/portfolio-corporate-action-repository', () => ({
  listPrismaPortfolioCorporateActionsByAccountIdForProfile:
    listCorporateActionsMock,
}));

jest.mock('@/lib/portfolio/portfolio-position-repository', () => ({
  getPrismaPortfolioPositionFreshnessByAccountIdForProfile:
    getPositionFreshnessMock,
  listPrismaPortfolioPositionsByAccountIdForProfile: listPositionsMock,
}));

jest.mock('@/lib/portfolio/portfolio-transaction-repository', () => ({
  getPrismaPortfolioTransactionFreshnessByAccountIdForProfile:
    getTransactionFreshnessMock,
  getPrismaPortfolioTransactionHistoryPresenceByAccountIdForProfile:
    getTransactionPresenceMock,
  listPrismaPortfolioAccountOnboardingTransactionsByAccountIdForProfile:
    listOnboardingTransactionsMock,
  listPrismaPortfolioCalculationTransactionsByAccountIdForProfile:
    listCalculationTransactionsMock,
  listPrismaPortfolioTransactionKindFilterSummariesByAccountIdForProfile:
    listTransactionFiltersMock,
  listPrismaPortfolioTransactionsPageByAccountIdForProfile:
    listTransactionPageMock,
}));

jest.mock('@/lib/portfolio/tax/lots/portfolio-tax-lot-repository', () => ({
  listPrismaPortfolioTaxLotsByAccountIdForProfile: listTaxLotsMock,
}));

jest.mock('@/lib/portfolio/portfolio-valuation-repository', () => ({
  getPrismaPortfolioValuationFreshnessByAccountIdForProfile:
    getValuationFreshnessMock,
  getPrismaPortfolioValuationHistoryPresenceByAccountIdForProfile:
    getValuationPresenceMock,
  listPrismaLatestPortfolioPositionValuationsByAccountIdForProfile:
    listLatestPositionValuationsMock,
  listPrismaPortfolioCalculationValuationSnapshotsByAccountIdForProfile:
    listCalculationValuationsMock,
  listPrismaPortfolioValuationPositionFilterSummariesByAccountIdForProfile:
    listValuationFiltersMock,
  listPrismaPortfolioValuationSnapshotGroupPageByAccountIdForProfile:
    listValuationPageMock,
}));

jest.mock('./_components/account-analysis-section', () => ({
  AccountAnalysisSection: () => null,
}));

jest.mock('./_components/account-summary-cards', () => ({
  AccountSummaryCards: () => null,
}));

jest.mock('./_components/account-term-deposit-overview', () => ({
  AccountTermDepositOverview: () => null,
}));

jest.mock('./_components/account-onboarding-card', () => ({
  AccountOnboardingCard: () => null,
}));

jest.mock('./_components/account-detail-content', () => ({
  AccountDetailContent: () => null,
}));

jest.mock('./_tax/account-fiscal-card-server', () => ({
  AccountFiscalCardServer: () => null,
}));

jest.mock('./_components/account-header-actions-section', () => ({
  AccountHeaderActionsSection: () => null,
}));

describe('composed account route repository boundaries', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getAuthenticatedAppUserMock.mockResolvedValue({
      email: 'owner@example.com',
    });
    getCurrentProfileMock.mockResolvedValue({ profile: createProfile() });
    getProfileBillingUsageMock.mockResolvedValue(createBillingUsage());
    findAccountMock.mockResolvedValue(createAccount());
    findAccountAggregateMock.mockResolvedValue(createAccountAggregate());
    listAccountTimelineMock.mockResolvedValue([]);
    listCorporateActionsMock.mockResolvedValue([]);
    listPositionsMock.mockResolvedValue([]);
    getPositionFreshnessMock.mockResolvedValue({
      count: 0,
      latestUpdatedAt: null,
    });
    listOnboardingTransactionsMock.mockResolvedValue([]);
    listCalculationTransactionsMock.mockResolvedValue([]);
    getTransactionPresenceMock.mockResolvedValue({
      hasAnyTransactions: false,
    });
    getTransactionFreshnessMock.mockResolvedValue({
      count: 0,
      latestUpdatedAt: null,
    });
    listTransactionFiltersMock.mockResolvedValue([]);
    listTransactionPageMock.mockResolvedValue(createEmptyPage());
    listTaxLotsMock.mockResolvedValue([]);
    getValuationPresenceMock.mockResolvedValue({
      hasAnyValuationSnapshots: false,
    });
    getValuationFreshnessMock.mockResolvedValue({
      count: 0,
      latestUpdatedAt: null,
    });
    listCalculationValuationsMock.mockResolvedValue([]);
    listLatestPositionValuationsMock.mockResolvedValue([]);
    listValuationFiltersMock.mockResolvedValue([]);
    listValuationPageMock.mockResolvedValue(createEmptyPage());
  });

  it.each([
    {
      expected: {
        calculationTransactions: 1,
        calculationValuations: 1,
        corporateActions: 1,
        latestPositionValuations: 1,
        taxLots: 1,
        transactionFilters: 0,
        transactionPage: 0,
        transactionPresence: 1,
        valuationFilters: 0,
        valuationPage: 0,
      },
      tab: 'positions',
    },
    {
      expected: {
        calculationTransactions: 0,
        calculationValuations: 0,
        corporateActions: 1,
        latestPositionValuations: 0,
        taxLots: 0,
        transactionFilters: 1,
        transactionPage: 1,
        transactionPresence: 1,
        valuationFilters: 0,
        valuationPage: 0,
      },
      tab: 'transactions',
    },
    {
      expected: {
        calculationTransactions: 0,
        calculationValuations: 1,
        corporateActions: 1,
        latestPositionValuations: 1,
        taxLots: 0,
        transactionFilters: 0,
        transactionPage: 0,
        transactionPresence: 0,
        valuationFilters: 1,
        valuationPage: 1,
      },
      tab: 'valuations',
    },
    {
      expected: {
        calculationTransactions: 0,
        calculationValuations: 0,
        corporateActions: 0,
        latestPositionValuations: 0,
        taxLots: 1,
        transactionFilters: 0,
        transactionPage: 0,
        transactionPresence: 0,
        valuationFilters: 0,
        valuationPage: 0,
      },
      tab: 'fiscal',
    },
  ])('starts only composed $tab repositories', async ({ expected, tab }) => {
    await executeComposedRoute(tab);

    expect(findAccountAggregateMock).toHaveBeenCalledTimes(1);
    expect(listAccountTimelineMock).toHaveBeenCalledTimes(1);
    expect(listPositionsMock).toHaveBeenCalledTimes(1);
    expect(listOnboardingTransactionsMock).toHaveBeenCalledTimes(1);
    expect(getValuationPresenceMock).toHaveBeenCalledTimes(1);
    expect(listCalculationTransactionsMock).toHaveBeenCalledTimes(
      expected.calculationTransactions,
    );
    expect(listCalculationValuationsMock).toHaveBeenCalledTimes(
      expected.calculationValuations,
    );
    expect(listCorporateActionsMock).toHaveBeenCalledTimes(
      expected.corporateActions,
    );
    expect(listLatestPositionValuationsMock).toHaveBeenCalledTimes(
      expected.latestPositionValuations,
    );
    expect(listTaxLotsMock).toHaveBeenCalledTimes(expected.taxLots);
    expect(getTransactionPresenceMock).toHaveBeenCalledTimes(
      expected.transactionPresence,
    );
    expect(listTransactionFiltersMock).toHaveBeenCalledTimes(
      expected.transactionFilters,
    );
    expect(listTransactionPageMock).toHaveBeenCalledTimes(
      expected.transactionPage,
    );
    expect(listValuationFiltersMock).toHaveBeenCalledTimes(
      expected.valuationFilters,
    );
    expect(listValuationPageMock).toHaveBeenCalledTimes(expected.valuationPage);
  });
});

async function executeComposedRoute(tab: string) {
  const [
    { default: AccountDetailPage },
    summaryModule,
    onboardingModule,
    analysisModule,
    activeModule,
  ] = await Promise.all([
    import('./page'),
    import('./_components/account-summary-section'),
    import('./_components/account-onboarding-section'),
    import('./_components/account-analysis-section-server'),
    import('./_components/account-detail-active-section'),
  ]);
  const route = await AccountDetailPage({
    params: Promise.resolve({ accountId: 'account-1' }),
    searchParams: Promise.resolve({ tab }),
  });
  const summary = findElement(route, summaryModule.AccountSummarySection);
  const onboarding = findElement(
    route,
    onboardingModule.AccountOnboardingSection,
  );
  const analysis = findElement(
    route,
    analysisModule.AccountAnalysisSectionServer,
  );
  const active = findElement(route, activeModule.AccountDetailActiveSection);

  await Promise.all([
    summaryModule.AccountSummarySection(summary.props as never),
    onboardingModule.AccountOnboardingSection(onboarding.props as never),
    analysisModule.AccountAnalysisSectionServer(analysis.props as never),
    executeActiveSection(active, activeModule.AccountDetailActiveSection),
  ]);
}

async function executeActiveSection(
  element: ReactElement,
  ActiveSection: (props: never) => Promise<ReactNode>,
) {
  const selected = await ActiveSection(element.props as never);

  if (!isReactElement(selected) || typeof selected.type !== 'function') {
    throw new Error('Expected one server-owned active account section.');
  }

  const SelectedSection = selected.type as (props: never) => Promise<ReactNode>;

  await SelectedSection(selected.props as never);
}

function findElement(
  node: ReactNode,
  type: ReactElement['type'],
): ReactElement {
  if (isReactElement(node)) {
    if (node.type === type) {
      return node;
    }

    for (const value of Object.values(node.props as Record<string, unknown>)) {
      try {
        return findElement(value as ReactNode, type);
      } catch {
        continue;
      }
    }
  }

  if (Array.isArray(node)) {
    for (const child of node) {
      try {
        return findElement(child, type);
      } catch {
        continue;
      }
    }
  }

  throw new Error('Expected composed route section was not found.');
}

function isReactElement(node: ReactNode): node is ReactElement {
  return typeof node === 'object' && node !== null && 'type' in node;
}

function createEmptyPage() {
  return { currentPage: 1, items: [], pageCount: 1, totalCount: 0 };
}

function createAccount() {
  return {
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    currency: 'EUR',
    id: 'account-1',
    institution: null,
    isArchived: false,
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    name: 'PEA',
    openedAt: new Date('2021-04-12T00:00:00.000Z'),
    perAnnuityStartAge: null,
    perAnnuityType: null,
    perContributionDeductibility: null,
    perDeductedContributionShareBps: null,
    taxExitMode: null,
    termDepositContract: null,
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  };
}

function createProfile() {
  return {
    displayName: null,
    id: 'profile-1',
    taxCapitalLossCarryforwardAmount: null,
    taxCapitalLossCarryforwards: [],
    taxCapitalLossCarryforwardTaxYear: null,
    taxHouseholdStatus: null,
    taxMarginalIncomeRate: null,
  };
}

function createBillingUsage() {
  return {
    entitlements: {
      accessPlan: 'FREE',
      portfolioImportsIncluded: true,
      positionLimit: null,
      taxHistoryEntryLimit: null,
      transactionLimit: null,
      valuationLimit: null,
    },
    usage: {
      portfolioPositionCount: 0,
      portfolioTransactionCount: 0,
      taxHistoryEntryCount: 0,
      valuationCount: 0,
    },
  };
}

function createAccountAggregate() {
  return {
    annualPerformance: {
      method: 'MODIFIED_DIETZ',
      rows: [],
    },
    cashBalance: '0.00',
    computedAt: new Date('2026-08-01T00:00:00.000Z'),
    latestCashBalance: null,
    latestPositionValue: null,
    latestTotalValue: null,
    latestValuedAt: null,
    realizedGainLossAmount: null,
    realizedGainLossCostBasis: null,
    realizedGainLossDirectFees: null,
    realizedGainLossExcludedCount: 0,
    realizedGainLossSalesProceeds: null,
    realizedGainLossTransactionCount: 0,
    taxTrackingSummary: null,
    unrealizedGainLossAmount: null,
    unrealizedGainLossRate: null,
    unrealizedGainTaxTrackingSummary: null,
  };
}
