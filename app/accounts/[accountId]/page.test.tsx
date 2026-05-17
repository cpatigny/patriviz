import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import type React from 'react';

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';

const getAuthenticatedAppUserMock = jest.fn<() => Promise<unknown>>();
const getCurrentProfileMock = jest.fn<() => Promise<unknown>>();
const findPrismaPortfolioAccountByIdForProfileIncludingArchivedMock =
  jest.fn<() => Promise<unknown>>();
const listPrismaPortfolioPositionsByAccountIdForProfileMock =
  jest.fn<() => Promise<unknown[]>>();
const listPrismaPortfolioCalculationTransactionsByAccountIdForProfileMock =
  jest.fn<(profileId: string, accountId: string) => Promise<unknown[]>>();
const listPrismaPortfolioTransactionsPageByAccountIdForProfileMock =
  jest.fn<(input: unknown) => Promise<unknown>>();
const getPrismaPortfolioTransactionHistoryPresenceByAccountIdForProfileMock =
  jest.fn<() => Promise<unknown>>();
const listPrismaPortfolioTransactionKindFilterSummariesByAccountIdForProfileMock =
  jest.fn<() => Promise<unknown[]>>();
const listPrismaPortfolioTaxLotsByAccountIdForProfileMock =
  jest.fn<() => Promise<unknown[]>>();
const listPrismaPortfolioTaxImportBatchesByAccountIdForProfileMock =
  jest.fn<() => Promise<unknown[]>>();
const listPrismaPortfolioCalculationValuationSnapshotsByAccountIdForProfileMock =
  jest.fn<(profileId: string, accountId: string) => Promise<unknown[]>>();
const listPrismaLatestPortfolioPositionValuationsByAccountIdForProfileMock =
  jest.fn<(profileId: string, accountId: string) => Promise<unknown[]>>();
const listPrismaPortfolioValuationSnapshotGroupPageByAccountIdForProfileMock =
  jest.fn<(input: unknown) => Promise<unknown>>();
const getPrismaPortfolioValuationHistoryPresenceByAccountIdForProfileMock =
  jest.fn<() => Promise<unknown>>();
const listPrismaPortfolioValuationPositionFilterSummariesByAccountIdForProfileMock =
  jest.fn<() => Promise<unknown[]>>();
const countPrismaPortfolioAccountDeletionBlockingDataMock =
  jest.fn<(accountId: string, accountKind: string) => Promise<number>>();
const mockAccountDetailContent = jest.fn<(props: unknown) => React.ReactNode>(
  () => <section>Contenu du compte</section>,
);

jest.mock('next/navigation', () => ({
  notFound: jest.fn(),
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
  ActionLink: ({ children }: { children: React.ReactNode }) => (
    <a>{children}</a>
  ),
}));

jest.mock('@/lib/auth/app-shell-runtime', () => ({
  getAuthenticatedAppUser: getAuthenticatedAppUserMock,
}));

jest.mock('@/lib/auth/profile-runtime', () => ({
  getCurrentProfile: getCurrentProfileMock,
}));

jest.mock('@/lib/portfolio/portfolio-account-repository', () => ({
  countPrismaPortfolioAccountDeletionBlockingData:
    countPrismaPortfolioAccountDeletionBlockingDataMock,
  findPrismaPortfolioAccountByIdForProfileIncludingArchived:
    findPrismaPortfolioAccountByIdForProfileIncludingArchivedMock,
}));

jest.mock('@/lib/portfolio/portfolio-position-repository', () => ({
  listPrismaPortfolioPositionsByAccountIdForProfile:
    listPrismaPortfolioPositionsByAccountIdForProfileMock,
}));

jest.mock('@/lib/portfolio/portfolio-transaction-repository', () => ({
  getPrismaPortfolioTransactionHistoryPresenceByAccountIdForProfile:
    getPrismaPortfolioTransactionHistoryPresenceByAccountIdForProfileMock,
  listPrismaPortfolioCalculationTransactionsByAccountIdForProfile:
    listPrismaPortfolioCalculationTransactionsByAccountIdForProfileMock,
  listPrismaPortfolioTransactionKindFilterSummariesByAccountIdForProfile:
    listPrismaPortfolioTransactionKindFilterSummariesByAccountIdForProfileMock,
  listPrismaPortfolioTransactionsPageByAccountIdForProfile:
    listPrismaPortfolioTransactionsPageByAccountIdForProfileMock,
}));

jest.mock('@/lib/portfolio/tax/lots/portfolio-tax-lot-repository', () => ({
  listPrismaPortfolioTaxLotsByAccountIdForProfile:
    listPrismaPortfolioTaxLotsByAccountIdForProfileMock,
}));

jest.mock(
  '@/lib/portfolio/tax/imports/portfolio-tax-import-repository',
  () => ({
    listPrismaPortfolioTaxImportBatchesByAccountIdForProfile:
      listPrismaPortfolioTaxImportBatchesByAccountIdForProfileMock,
  }),
);

jest.mock('@/lib/portfolio/portfolio-valuation-repository', () => ({
  getPrismaPortfolioValuationHistoryPresenceByAccountIdForProfile:
    getPrismaPortfolioValuationHistoryPresenceByAccountIdForProfileMock,
  listPrismaLatestPortfolioPositionValuationsByAccountIdForProfile:
    listPrismaLatestPortfolioPositionValuationsByAccountIdForProfileMock,
  listPrismaPortfolioCalculationValuationSnapshotsByAccountIdForProfile:
    listPrismaPortfolioCalculationValuationSnapshotsByAccountIdForProfileMock,
  listPrismaPortfolioValuationPositionFilterSummariesByAccountIdForProfile:
    listPrismaPortfolioValuationPositionFilterSummariesByAccountIdForProfileMock,
  listPrismaPortfolioValuationSnapshotGroupPageByAccountIdForProfile:
    listPrismaPortfolioValuationSnapshotGroupPageByAccountIdForProfileMock,
}));

jest.mock('../delete-portfolio-account-button', () => ({
  DeletePortfolioAccountButton: ({
    hasLinkedData,
  }: {
    hasLinkedData: boolean;
  }) => (
    <button disabled={hasLinkedData} type="button">
      Supprimer définitivement
    </button>
  ),
  DeletePortfolioAccountLinkedDataWarning: () => <p>Suppression impossible</p>,
}));

jest.mock('../archive-portfolio-account-button', () => ({
  ArchivePortfolioAccountButton: () => <button>Archiver</button>,
}));

jest.mock('../edit-portfolio-account-dialog', () => ({
  EditPortfolioAccountDialog: ({
    hasLinkedData,
  }: {
    hasLinkedData: boolean;
  }) => <button>{hasLinkedData ? 'Type verrouillé' : 'Modifier'}</button>,
}));

jest.mock('../restore-portfolio-account-button', () => ({
  RestorePortfolioAccountButton: () => <button>Restaurer</button>,
}));

jest.mock('./_components/account-detail-content', () => ({
  AccountDetailContent: (props: unknown) => mockAccountDetailContent(props),
}));

jest.mock('./_components/account-summary-cards', () => ({
  AccountSummaryCards: () => <section>Résumé du compte</section>,
}));

jest.mock('./_tax/account-fiscal-card-deferred', () => ({
  AccountFiscalCardDeferred: () => <section>Fiscalité du compte</section>,
}));

jest.mock('./_tax/account-tax-import-card', () => ({
  AccountTaxImportCard: () => <section>Import fiscal du compte</section>,
}));

describe('AccountDetailPage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getAuthenticatedAppUserMock.mockResolvedValue({
      email: 'owner@example.com',
    });
    getCurrentProfileMock.mockResolvedValue({
      profile: { id: 'profile-1' },
    });
    listPrismaPortfolioPositionsByAccountIdForProfileMock.mockResolvedValue([]);
    listPrismaPortfolioCalculationTransactionsByAccountIdForProfileMock.mockResolvedValue(
      [],
    );
    getPrismaPortfolioTransactionHistoryPresenceByAccountIdForProfileMock.mockResolvedValue(
      { hasAnyTransactions: false },
    );
    listPrismaPortfolioTransactionKindFilterSummariesByAccountIdForProfileMock.mockResolvedValue(
      [],
    );
    listPrismaPortfolioTransactionsPageByAccountIdForProfileMock.mockResolvedValue(
      {
        currentPage: 1,
        items: [],
        pageCount: 1,
        totalCount: 0,
      },
    );
    listPrismaPortfolioTaxLotsByAccountIdForProfileMock.mockResolvedValue([]);
    listPrismaPortfolioTaxImportBatchesByAccountIdForProfileMock.mockResolvedValue(
      [],
    );
    listPrismaPortfolioCalculationValuationSnapshotsByAccountIdForProfileMock.mockResolvedValue(
      [],
    );
    listPrismaLatestPortfolioPositionValuationsByAccountIdForProfileMock.mockResolvedValue(
      [],
    );
    getPrismaPortfolioValuationHistoryPresenceByAccountIdForProfileMock.mockResolvedValue(
      { hasAnyValuationSnapshots: false },
    );
    listPrismaPortfolioValuationPositionFilterSummariesByAccountIdForProfileMock.mockResolvedValue(
      [],
    );
    listPrismaPortfolioValuationSnapshotGroupPageByAccountIdForProfileMock.mockResolvedValue(
      {
        currentPage: 1,
        items: [],
        pageCount: 1,
        totalCount: 0,
      },
    );
    countPrismaPortfolioAccountDeletionBlockingDataMock.mockResolvedValue(0);
  });

  it('allows deleting an archived single-balance account with only its required position', async () => {
    findPrismaPortfolioAccountByIdForProfileIncludingArchivedMock.mockResolvedValue(
      createArchivedAccount(PORTFOLIO_ACCOUNT_KINDS.ldds),
    );
    listPrismaPortfolioPositionsByAccountIdForProfileMock.mockResolvedValue([
      { id: 'position-balance' },
    ]);
    countPrismaPortfolioAccountDeletionBlockingDataMock.mockResolvedValue(0);

    const { default: AccountDetailPage } = await import('./page');

    render(
      await AccountDetailPage({
        params: Promise.resolve({ accountId: 'account-1' }),
      }),
    );

    expect(
      countPrismaPortfolioAccountDeletionBlockingDataMock,
    ).toHaveBeenCalledWith('account-1', PORTFOLIO_ACCOUNT_KINDS.ldds);
    expect(
      screen.getByRole('button', { name: 'Supprimer définitivement' }),
    ).toBeEnabled();
    expect(
      screen.queryByText('Suppression impossible'),
    ).not.toBeInTheDocument();
  });

  it('keeps active account kind editing locked by any linked position data', async () => {
    findPrismaPortfolioAccountByIdForProfileIncludingArchivedMock.mockResolvedValue(
      createActiveAccount(PORTFOLIO_ACCOUNT_KINDS.ldds),
    );
    listPrismaPortfolioPositionsByAccountIdForProfileMock.mockResolvedValue([
      { id: 'position-balance' },
    ]);

    const { default: AccountDetailPage } = await import('./page');

    render(
      await AccountDetailPage({
        params: Promise.resolve({ accountId: 'account-1' }),
      }),
    );

    expect(
      screen.getByRole('button', { name: 'Type verrouillé' }),
    ).toBeVisible();
    expect(screen.getByText('Établissement')).toBeVisible();
    expect(screen.getByText('Non renseigné')).toBeVisible();
    expect(screen.getByText('Date d’ouverture')).toBeVisible();
    expect(screen.getByText('12/04/2021')).toBeVisible();
    expect(
      countPrismaPortfolioAccountDeletionBlockingDataMock,
    ).not.toHaveBeenCalled();
  });

  it('loads operation and valuation history pages from URL filters', async () => {
    findPrismaPortfolioAccountByIdForProfileIncludingArchivedMock.mockResolvedValue(
      createActiveAccount(PORTFOLIO_ACCOUNT_KINDS.pea),
    );
    listPrismaPortfolioTransactionsPageByAccountIdForProfileMock.mockResolvedValue(
      {
        currentPage: 2,
        items: [{ id: 'transaction-page-row' }],
        pageCount: 4,
        totalCount: 35,
      },
    );
    listPrismaPortfolioValuationSnapshotGroupPageByAccountIdForProfileMock.mockResolvedValue(
      {
        currentPage: 3,
        items: [
          {
            id: 'valuation-page-row',
            portfolioPositionId: 'position-1',
            valuedAt: new Date('2026-06-30T00:00:00.000Z'),
          },
        ],
        pageCount: 5,
        totalCount: 12,
      },
    );

    const { default: AccountDetailPage } = await import('./page');

    render(
      await AccountDetailPage({
        params: Promise.resolve({ accountId: 'account-1' }),
        searchParams: Promise.resolve({
          opEnd: '2026-12-31',
          opKind: 'BUY',
          opPage: '2',
          opQuery: 'air liquide',
          opStart: '2026-01-01',
          valEnd: '2026-10-31',
          valPage: '3',
          valPosition: 'position-1',
          valQuery: 'cw8',
          valStart: '2026-03-01',
        }),
      }),
    );

    expect(
      listPrismaPortfolioTransactionsPageByAccountIdForProfileMock,
    ).toHaveBeenCalledWith({
      accountId: 'account-1',
      currentPage: 2,
      filters: {
        endDate: '2026-12-31',
        kind: 'BUY',
        query: 'air liquide',
        startDate: '2026-01-01',
      },
      pageSize: 10,
      profileId: 'profile-1',
    });
    expect(
      listPrismaPortfolioCalculationTransactionsByAccountIdForProfileMock,
    ).toHaveBeenCalledWith('profile-1', 'account-1');
    expect(
      listPrismaPortfolioValuationSnapshotGroupPageByAccountIdForProfileMock,
    ).toHaveBeenCalledWith({
      accountId: 'account-1',
      currentPage: 3,
      filters: {
        endDate: '2026-10-31',
        positionId: 'position-1',
        query: 'cw8',
        startDate: '2026-03-01',
      },
      pageSize: 3,
      profileId: 'profile-1',
    });
    expect(
      listPrismaPortfolioCalculationValuationSnapshotsByAccountIdForProfileMock,
    ).toHaveBeenCalledWith('profile-1', 'account-1');
    expect(
      listPrismaLatestPortfolioPositionValuationsByAccountIdForProfileMock,
    ).toHaveBeenCalledWith('profile-1', 'account-1');
    expect(
      listPrismaPortfolioTaxImportBatchesByAccountIdForProfileMock,
    ).not.toHaveBeenCalled();
    expect(mockAccountDetailContent).toHaveBeenCalledWith(
      expect.objectContaining({
        transactionHistory: expect.objectContaining({
          currentPage: 2,
          totalCount: 35,
          transactions: [{ id: 'transaction-page-row' }],
        }),
        valuationHistory: expect.objectContaining({
          currentPage: 3,
          totalCount: 12,
          valuationSnapshots: [
            expect.objectContaining({ id: 'valuation-page-row' }),
          ],
        }),
      }),
    );
  });
});

function createArchivedAccount(kind: string) {
  return {
    ...createActiveAccount(kind),
    isArchived: true,
  };
}

function createActiveAccount(kind: string) {
  return {
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    currency: 'EUR',
    id: 'account-1',
    institution: null,
    isArchived: false,
    kind,
    name: 'LDDS',
    openedAt: new Date('2021-04-12T00:00:00.000Z'),
    perContributionDeductibility: null,
    taxExitMode: null,
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  };
}
