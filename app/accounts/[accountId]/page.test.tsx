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
const listPrismaPortfolioTransactionsByAccountIdForProfileMock =
  jest.fn<() => Promise<unknown[]>>();
const listPrismaPortfolioTaxLotsByAccountIdForProfileMock =
  jest.fn<() => Promise<unknown[]>>();
const listPrismaPortfolioTaxImportBatchesByAccountIdForProfileMock =
  jest.fn<() => Promise<unknown[]>>();
const listPrismaPortfolioValuationSnapshotsByAccountIdForProfileMock =
  jest.fn<() => Promise<unknown[]>>();
const countPrismaPortfolioAccountDeletionBlockingDataMock =
  jest.fn<(accountId: string, accountKind: string) => Promise<number>>();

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
  listPrismaPortfolioTransactionsByAccountIdForProfile:
    listPrismaPortfolioTransactionsByAccountIdForProfileMock,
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
  listPrismaPortfolioValuationSnapshotsByAccountIdForProfile:
    listPrismaPortfolioValuationSnapshotsByAccountIdForProfileMock,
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
  AccountDetailContent: () => <section>Contenu du compte</section>,
}));

jest.mock('./_components/account-summary-cards', () => ({
  AccountSummaryCards: () => <section>Résumé du compte</section>,
}));

jest.mock('./_tax/account-tax-assumptions-card', () => ({
  AccountTaxAssumptionsCard: () => (
    <section>Paramètres fiscaux du compte</section>
  ),
}));

jest.mock('./_tax/account-tax-history-card', () => ({
  AccountTaxHistoryCard: () => (
    <section>Données fiscales utilisées pour l’estimation</section>
  ),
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
    listPrismaPortfolioTransactionsByAccountIdForProfileMock.mockResolvedValue(
      [],
    );
    listPrismaPortfolioTaxLotsByAccountIdForProfileMock.mockResolvedValue([]);
    listPrismaPortfolioTaxImportBatchesByAccountIdForProfileMock.mockResolvedValue(
      [],
    );
    listPrismaPortfolioValuationSnapshotsByAccountIdForProfileMock.mockResolvedValue(
      [],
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
