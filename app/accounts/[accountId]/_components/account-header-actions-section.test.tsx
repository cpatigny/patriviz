import { render, screen } from '@testing-library/react';
import { describe, expect, it, jest } from '@jest/globals';

import type { PortfolioAccountDetail } from '@/lib/types/portfolio';
import type { loadAccountHeaderActionsServerData } from '../_services/account-detail-server-data';

jest.mock('../_services/account-detail-server-data', () => ({
  loadAccountHeaderActionsServerData: jest.fn(),
}));

jest.mock('../../archive-portfolio-account-button', () => ({
  ArchivePortfolioAccountButton: ({
    presentation,
  }: {
    presentation?: 'button' | 'menuItem';
  }) => (
    <button>
      {presentation === 'menuItem' ? 'Archiver menu' : 'Archiver'}
    </button>
  ),
}));

jest.mock('../../delete-portfolio-account-button', () => ({
  DeletePortfolioAccountButton: () => <button>Supprimer</button>,
  DeletePortfolioAccountLinkedDataWarning: () => <p>Suppression impossible</p>,
}));

jest.mock('../../edit-portfolio-account-dialog', () => ({
  EditPortfolioAccountDialog: ({
    presentation,
  }: {
    presentation?: 'button' | 'menuItem';
  }) => (
    <button>
      {presentation === 'menuItem'
        ? 'Modifier le compte menu'
        : 'Modifier le compte'}
    </button>
  ),
}));

jest.mock('../../restore-portfolio-account-button', () => ({
  RestorePortfolioAccountButton: () => <button>Restaurer</button>,
}));

jest.mock('./portfolio-import-dialog', () => ({
  PortfolioImportDialog: () => <button>Importer</button>,
}));

describe('AccountHeaderActionsSection', () => {
  it('renders each active account command once in one responsive action group', async () => {
    const {
      AccountHeaderActionsSection,
      mockLoadAccountHeaderActionsServerData,
    } = await loadAccountHeaderActionsSectionTestModules();

    mockLoadAccountHeaderActionsServerData.mockResolvedValueOnce({
      earliestHistoricalDataDate: null,
      hasAnyTransactions: false,
      hasAnyValuationSnapshots: false,
      positionShells: [],
    });

    render(
      await AccountHeaderActionsSection({
        account: createAccount({ isArchived: false }),
        accountDeletionBlockingDataCountPromise: Promise.resolve(0),
        accountDetailDataPromises: {} as never,
        canUsePortfolioImports: true,
        currentPlan: 'FREE',
      }),
    );

    const actions = screen.getByTestId('account-header-actions');

    expect(actions).toHaveClass('flex');
    expect(actions).toHaveClass('flex-wrap');
    expect(screen.getAllByRole('button', { name: 'Importer' })).toHaveLength(1);
    expect(
      screen.getByRole('button', { name: 'Ouvrir les actions du compte' }),
    ).toBeVisible();
    expect(screen.getAllByText('Modifier le compte menu')).toHaveLength(1);
    expect(screen.getAllByText('Archiver menu')).toHaveLength(1);
  });

  it('keeps archived account actions on a wrapping row from mobile', async () => {
    const {
      AccountHeaderActionsSection,
      mockLoadAccountHeaderActionsServerData,
    } = await loadAccountHeaderActionsSectionTestModules();

    mockLoadAccountHeaderActionsServerData.mockResolvedValueOnce({
      earliestHistoricalDataDate: null,
      hasAnyTransactions: false,
      hasAnyValuationSnapshots: false,
      positionShells: [],
    });

    render(
      await AccountHeaderActionsSection({
        account: createAccount({ isArchived: true }),
        accountDeletionBlockingDataCountPromise: Promise.resolve(0),
        accountDetailDataPromises: {} as never,
        canUsePortfolioImports: true,
        currentPlan: 'FREE',
      }),
    );

    const actions = screen.getByRole('button', {
      name: 'Restaurer',
    }).parentElement;

    expect(actions).toHaveClass('flex-row');
    expect(actions).toHaveClass('flex-wrap');
    expect(actions).not.toHaveClass('flex-col');
  });

  it('keeps the deletion-blocked explanation alongside archived actions', async () => {
    const {
      AccountHeaderActionsSection,
      mockLoadAccountHeaderActionsServerData,
    } = await loadAccountHeaderActionsSectionTestModules();

    mockLoadAccountHeaderActionsServerData.mockResolvedValueOnce({
      earliestHistoricalDataDate: null,
      hasAnyTransactions: false,
      hasAnyValuationSnapshots: false,
      positionShells: [],
    });

    render(
      await AccountHeaderActionsSection({
        account: createAccount({ isArchived: true }),
        accountDeletionBlockingDataCountPromise: Promise.resolve(1),
        accountDetailDataPromises: {} as never,
        canUsePortfolioImports: true,
        currentPlan: 'FREE',
      }),
    );

    expect(screen.getByText('Suppression impossible')).toBeVisible();
  });
});

async function loadAccountHeaderActionsSectionTestModules() {
  const [{ AccountHeaderActionsSection }, serverData] = await Promise.all([
    import('./account-header-actions-section'),
    import('../_services/account-detail-server-data'),
  ]);

  return {
    AccountHeaderActionsSection,
    mockLoadAccountHeaderActionsServerData:
      serverData.loadAccountHeaderActionsServerData as jest.MockedFunction<
        typeof loadAccountHeaderActionsServerData
      >,
  };
}

function createAccount({
  isArchived,
}: {
  isArchived: boolean;
}): PortfolioAccountDetail {
  return {
    currency: 'EUR',
    id: 'account-1',
    institution: null,
    isArchived,
    kind: 'PEA',
    name: 'PEA',
    openedAt: new Date('2026-01-01T00:00:00.000Z'),
  } as PortfolioAccountDetail;
}
