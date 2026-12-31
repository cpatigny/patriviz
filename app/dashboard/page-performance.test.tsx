import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { ReactElement, ReactNode } from 'react';

import {
  demoDashboardAllocationData,
  demoDashboardKpiData,
} from '@/app/demo/demo-dashboard-data';

const getAuthenticatedAppUserMock = jest.fn<() => Promise<unknown>>();
const getCurrentProfileMock = jest.fn<() => Promise<unknown>>();
const countAccountsMock = jest.fn<() => Promise<number>>();
const countPositionsMock = jest.fn<() => Promise<number>>();
const countTransactionsMock = jest.fn<() => Promise<number>>();
const countValuationsMock = jest.fn<() => Promise<number>>();
const findProfileAggregateMock = jest.fn<() => Promise<unknown>>();
const listProfileTimelineMock =
  jest.fn<(input: { kind: string }) => Promise<unknown[]>>();
const listPeriodTransactionsMock = jest.fn<() => Promise<unknown[]>>();
const readCacheMock = jest.fn<(input: { name: string }) => Promise<unknown>>();
const writeCacheMock = jest.fn<(input: unknown) => Promise<boolean>>();
const readThroughCacheMock = jest.fn(
  async (input: {
    load: () => Promise<unknown>;
    name: string;
    parts: readonly string[];
    schema: unknown;
    scope: string;
    ttlSeconds: number;
  }) => {
    const cachedData = (await readCacheMock(input)) as
      | { hit: false; value: null }
      | { hit: true; value: unknown };

    if (cachedData.hit) {
      return cachedData.value;
    }

    const value = await input.load();

    await writeCacheMock({ ...input, load: undefined, value } as never);

    return value;
  },
);

jest.mock('next/navigation', () => ({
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

jest.mock('@/lib/cache/cache-runtime', () => ({
  readCache: readCacheMock,
  readThroughCache: readThroughCacheMock,
  writeCache: writeCacheMock,
}));

jest.mock('@/lib/portfolio/portfolio-account-repository', () => ({
  countPrismaPortfolioAccountsByProfileId: countAccountsMock,
  listPrismaActivePortfolioAccountsByProfileId: jest.fn(async () => []),
}));

jest.mock('@/lib/portfolio/portfolio-analytics-aggregate-repository', () => ({
  findUsablePrismaPortfolioProfileAnalyticsAggregate: findProfileAggregateMock,
  listPrismaActivePortfolioAccountAnalyticsAggregateCoverage: jest.fn(
    async () => ({ activeAccountIds: [], aggregates: [] }),
  ),
}));

jest.mock(
  '@/lib/portfolio/portfolio-analytics-timeline-aggregate-repository',
  () => ({
    listUsablePrismaPortfolioProfileTimelineAggregate: listProfileTimelineMock,
  }),
);

jest.mock('@/lib/portfolio/portfolio-corporate-action-repository', () => ({
  listPrismaPortfolioCorporateActionsByProfileId: jest.fn(async () => []),
}));

jest.mock('@/lib/portfolio/portfolio-position-repository', () => ({
  countPrismaActivePortfolioPositionsByProfileId: countPositionsMock,
  listPrismaPortfolioPositionsByProfileId: jest.fn(async () => []),
}));

jest.mock('@/lib/portfolio/portfolio-transaction-repository', () => ({
  countPrismaPortfolioTransactionsByProfileId: countTransactionsMock,
  listPrismaPortfolioCalculationTransactionsByProfileId: jest.fn(
    async () => [],
  ),
  listPrismaPortfolioDashboardPeriodTransactionsByProfileId:
    listPeriodTransactionsMock,
  listPrismaPortfolioDashboardTransactionAggregatesByProfileId: jest.fn(
    async () => [],
  ),
  listPrismaPortfolioTransactionsByProfileId: jest.fn(async () => []),
}));

jest.mock('@/lib/portfolio/portfolio-valuation-repository', () => ({
  countPrismaActivePortfolioValuationSnapshotsByProfileId: countValuationsMock,
  listPrismaLatestActivePortfolioAccountValuationsByProfileId: jest.fn(
    async () => [],
  ),
  listPrismaLatestActivePortfolioPositionValuationsByProfileId: jest.fn(
    async () => [],
  ),
  listPrismaPortfolioCalculationValuationSnapshotsByProfileId: jest.fn(
    async () => [],
  ),
}));

jest.mock('@/lib/portfolio/tax/lots/portfolio-tax-lot-repository', () => ({
  listPrismaPortfolioTaxLotsByProfileId: jest.fn(async () => []),
}));

jest.mock('./_components/dashboard-onboarding-section', () => ({
  DashboardOnboardingSection: () => null,
  DashboardSetupChecklistSection: () => null,
}));

describe('composed dashboard route repository boundaries', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getAuthenticatedAppUserMock.mockResolvedValue({
      email: 'owner@example.com',
    });
    getCurrentProfileMock.mockResolvedValue({ profile: createProfile() });
    countAccountsMock.mockResolvedValue(1);
    countPositionsMock.mockResolvedValue(1);
    countTransactionsMock.mockResolvedValue(1);
    countValuationsMock.mockResolvedValue(1);
    findProfileAggregateMock.mockResolvedValue({
      annualPerformance: createAnnualPerformance(),
      computedAt: new Date('2026-08-01T00:00:00.000Z'),
      netCashContributions: '1000.00',
    });
    listProfileTimelineMock.mockImplementation(async ({ kind }) => [
      {
        computedAt: new Date('2026-08-01T00:00:00.000Z'),
        value:
          kind === 'WEALTH'
            ? {
                accounts: [],
                totalValue: '1100.00',
                valuedAt: '2026-06-30T00:00:00.000Z',
              }
            : {
                investedValue: '1000.00',
                totalValue: '1100.00',
                valuedAt: '2026-06-30T00:00:00.000Z',
              },
      },
    ]);
    listPeriodTransactionsMock.mockResolvedValue([]);
    readCacheMock.mockImplementation(async ({ name }) => {
      if (name === 'kpi') {
        return { hit: true, value: demoDashboardKpiData };
      }

      if (name === 'compact-allocation') {
        return { hit: true, value: demoDashboardAllocationData };
      }

      return { hit: false, value: null };
    });
    writeCacheMock.mockResolvedValue(true);
  });

  it('shares one cold timeline and bounded-period workload between cockpit and annual performance', async () => {
    const [{ default: DashboardPage }, cockpitModule, deferredSectionsModule] =
      await Promise.all([
        import('./page'),
        import('./_components/dashboard-cockpit-section'),
        import('./_components/dashboard-deferred-sections'),
      ]);
    const route = await DashboardPage();
    const cockpit = findElement(route, cockpitModule.DashboardCockpitSection);
    const analysisPanel = findFunctionElement(route, 'DashboardAnalysisPanel');
    const analysis = (analysisPanel.type as (props: never) => ReactNode)(
      analysisPanel.props as never,
    );
    const annualPerformance = findElement(
      analysis,
      deferredSectionsModule.DashboardAnnualPerformanceSection,
    );

    expect(cockpit.props.secondaryDataPromise).toBe(
      annualPerformance.props.secondaryDataPromise,
    );

    await Promise.all([
      cockpitModule.DashboardCockpitSection(cockpit.props as never),
      deferredSectionsModule.DashboardAnnualPerformanceSection(
        annualPerformance.props as never,
      ),
    ]);

    expect(listProfileTimelineMock).toHaveBeenCalledTimes(2);
    expect(listProfileTimelineMock).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'WEALTH' }),
    );
    expect(listProfileTimelineMock).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'INVESTMENT_VALUE' }),
    );
    expect(listPeriodTransactionsMock).toHaveBeenCalledTimes(1);
  });
});

function findElement(
  node: ReactNode,
  type: ReactElement['type'],
): ReactElement<Record<string, unknown>> {
  if (isReactElement(node)) {
    if (node.type === type) {
      return node as ReactElement<Record<string, unknown>>;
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

  throw new Error('Expected composed dashboard section was not found.');
}

function findFunctionElement(node: ReactNode, name: string): ReactElement {
  if (isReactElement(node)) {
    if (typeof node.type === 'function' && node.type.name === name) {
      return node;
    }

    for (const value of Object.values(node.props as Record<string, unknown>)) {
      try {
        return findFunctionElement(value as ReactNode, name);
      } catch {
        continue;
      }
    }
  }

  if (Array.isArray(node)) {
    for (const child of node) {
      try {
        return findFunctionElement(child, name);
      } catch {
        continue;
      }
    }
  }

  throw new Error(`Expected composed ${name} was not found.`);
}

function isReactElement(node: ReactNode): node is ReactElement {
  return typeof node === 'object' && node !== null && 'type' in node;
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

function createAnnualPerformance() {
  return {
    method: 'MODIFIED_DIETZ',
    rows: [
      {
        endValue: '1100.00',
        endValuedAt: '2026-12-31T00:00:00.000Z',
        gainLossAmount: '100.00',
        label: '2026',
        method: 'MODIFIED_DIETZ',
        netCashContributionsAmount: '0.00',
        performanceNeutralizedFlowsAmount: '0.00',
        performanceRate: 0.1,
        startValue: '1000.00',
        startValuedAt: '2026-01-01T00:00:00.000Z',
        status: 'complete',
        usesCarriedEndValue: false,
        usesCarriedStartValue: false,
        year: 2026,
      },
    ],
  };
}
