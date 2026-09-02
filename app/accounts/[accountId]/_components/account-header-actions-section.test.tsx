import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, jest } from '@jest/globals';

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
    <button role={presentation === 'menuItem' ? 'menuitem' : undefined}>
      {presentation === 'menuItem' ? 'Archiver menu' : 'Archiver'}
    </button>
  ),
}));

jest.mock('../../delete-portfolio-account-button', () => ({
  DeletePortfolioAccountButton: ({
    hasLinkedData,
  }: {
    hasLinkedData: boolean;
  }) => <button disabled={hasLinkedData}>Supprimer</button>,
  DeletePortfolioAccountLinkedDataWarning: () => <p>Suppression impossible</p>,
}));

jest.mock('../../edit-portfolio-account-dialog', () => ({
  EditPortfolioAccountDialog: ({
    presentation,
  }: {
    presentation?: 'button' | 'menuItem';
  }) => (
    <button role={presentation === 'menuItem' ? 'menuitem' : undefined}>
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
  PortfolioImportDialog: ({
    canUsePortfolioImports,
    currentPlan,
    triggerClassName,
    triggerPresentation,
  }: {
    canUsePortfolioImports: boolean;
    currentPlan: string;
    triggerClassName?: string;
    triggerPresentation?: string;
  }) => (
    <button
      className={triggerClassName}
      data-can-use-portfolio-imports={String(canUsePortfolioImports)}
      data-current-plan={currentPlan}
      data-testid="account-header-import"
      data-trigger-presentation={triggerPresentation}
    >
      Importer
    </button>
  ),
}));

describe('AccountHeaderActionsSection', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders inline phone actions with reachable secondary commands', async () => {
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
        accountDetailDataLoaders: {} as never,
        billingUsagePromise: createBillingUsagePromise(),
      }),
    );

    const actions = screen.getByTestId('account-header-actions');
    const importTrigger = screen.getByTestId('account-header-import');

    expect(actions).toHaveClass('flex');
    expect(actions).toHaveClass('flex-row', 'flex-wrap', 'items-center');
    expect(importTrigger).toHaveAttribute(
      'data-trigger-presentation',
      'primary',
    );
    expect(importTrigger).toHaveAttribute('data-current-plan', 'PRO');
    expect(importTrigger).toHaveAttribute(
      'data-can-use-portfolio-imports',
      'false',
    );
    expect(screen.getAllByRole('button', { name: 'Importer' })).toHaveLength(1);
    const menuTrigger = screen.getByRole('button', {
      name: 'Ouvrir les actions du compte — Gérer',
    });
    expect(menuTrigger).toBeVisible();
    expect(menuTrigger).toHaveTextContent('Gérer');
    expect(menuTrigger).toHaveClass('h-11');

    fireEvent.click(menuTrigger);

    expect(
      screen.getAllByRole('menuitem', { name: 'Modifier le compte menu' }),
    ).toHaveLength(1);
    expect(
      screen.getAllByRole('menuitem', { name: 'Archiver menu' }),
    ).toHaveLength(1);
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
        accountDetailDataLoaders: {} as never,
        billingUsagePromise: new Promise(() => {}) as never,
      }),
    );

    const actions = screen.getByRole('button', {
      name: 'Restaurer',
    }).parentElement;

    expect(actions).toHaveClass('flex-row');
    expect(actions).toHaveClass('flex-wrap');
    expect(actions).not.toHaveClass('flex-col');
    expect(mockLoadAccountHeaderActionsServerData).not.toHaveBeenCalled();
  });

  it('keeps Restore available while disabling deletion and explaining the linked-data block', async () => {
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
        accountDetailDataLoaders: {} as never,
        billingUsagePromise: createBillingUsagePromise(),
      }),
    );

    expect(screen.getByRole('button', { name: 'Restaurer' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Supprimer' })).toBeDisabled();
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

function createBillingUsagePromise() {
  return Promise.resolve({
    entitlements: {
      accessPlan: 'PRO',
      portfolioImportsIncluded: false,
    },
    usage: {},
  }) as never;
}
