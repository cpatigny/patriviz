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
  DeletePortfolioAccountLinkedDataWarning: () => null,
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
  it('keeps active account desktop actions together from the small breakpoint', async () => {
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

    const actions = screen.getByRole('button', {
      name: 'Importer',
    }).parentElement;

    expect(actions).toHaveClass('hidden');
    expect(actions).toHaveClass('flex-row');
    expect(actions).toHaveClass('flex-wrap');
    expect(actions).toHaveClass('sm:flex');
    expect(actions).not.toHaveClass('flex-col');
    expect(
      screen.getByRole('button', { name: 'Modifier le compte' }).parentElement,
    ).toHaveClass('hidden', 'sm:block');
    expect(
      screen.getByRole('button', { name: 'Archiver' }).parentElement,
    ).toHaveClass('hidden', 'sm:block');
    expect(
      screen.queryByRole('button', { name: 'Ouvrir les actions du compte' }),
    ).not.toBeInTheDocument();
  });

  it('renders account management actions in the mobile menu presentation', async () => {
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
        presentation: 'mobileMenu',
      }),
    );

    expect(screen.getByText('Modifier le compte menu')).toBeInTheDocument();
    expect(screen.getByText('Archiver menu')).toBeInTheDocument();
    const mobileActionsWrapper = screen.getByRole('button', {
      name: 'Ouvrir les actions du compte',
    }).parentElement;

    expect(mobileActionsWrapper).toHaveClass('sm:hidden');
  });

  it('renders only import in the mobile primary action presentation', async () => {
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
        presentation: 'mobilePrimaryAction',
      }),
    );

    expect(
      screen.getByRole('button', { name: 'Importer' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Archiver' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Modifier le compte' }),
    ).not.toBeInTheDocument();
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
