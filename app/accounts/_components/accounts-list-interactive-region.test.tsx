import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';

const replaceMock = jest.fn();
let searchParamsMock = new URLSearchParams();

jest.mock('next/navigation', () => ({
  useRouter: () => ({ replace: replaceMock }),
  useSearchParams: () => searchParamsMock,
}));

jest.mock('../add-portfolio-account-dialog', () => ({
  AddPortfolioAccountDialog: () => <button>Ajouter un compte</button>,
}));

describe('AccountsListInteractiveRegion', () => {
  beforeEach(() => {
    replaceMock.mockReset();
    searchParamsMock = new URLSearchParams();
  });

  it('finishes a transition when the URL changes but the normalized server query stays equal', async () => {
    const { AccountsListInteractiveRegion } =
      await import('./accounts-list-interactive-region');
    const { rerender } = render(
      <AccountsListInteractiveRegion
        activeCount={7}
        archivedCount={2}
        searchQuery="pea"
        showsArchivedAccounts={false}
      >
        <button>Compte courant</button>
      </AccountsListInteractiveRegion>,
    );

    const searchbox = screen.getByRole('searchbox', {
      name: 'Rechercher un compte',
    });
    fireEvent.change(searchbox, { target: { value: 'PÉA' } });
    fireEvent.click(screen.getByRole('button', { name: 'Rechercher' }));

    expect(screen.getByTestId('accounts-register-transition')).toHaveAttribute(
      'aria-busy',
      'true',
    );

    searchParamsMock = new URLSearchParams('search=P%C3%89A');
    rerender(
      <AccountsListInteractiveRegion
        activeCount={7}
        archivedCount={2}
        searchQuery="pea"
        showsArchivedAccounts={false}
      >
        <button>Compte courant</button>
      </AccountsListInteractiveRegion>,
    );

    expect(screen.getByTestId('accounts-register-transition')).toHaveAttribute(
      'aria-busy',
      'false',
    );
    expect(screen.getByRole('button', { name: 'Rechercher' })).toBeEnabled();
  });

  it('uses the local transition when clearing an empty search result', async () => {
    const { AccountsListInteractiveRegion } =
      await import('./accounts-list-interactive-region');
    render(
      <AccountsListInteractiveRegion
        activeCount={7}
        archivedCount={2}
        emptyStateProps={{
          hasSearchQuery: true,
          portfolioAccountLimitReached: false,
          searchQuery: 'introuvable',
          showsArchivedAccounts: true,
        }}
        searchQuery="introuvable"
        showsArchivedAccounts
      />,
    );

    expect(
      screen.getByRole('heading', {
        name: 'Aucun compte ne correspond à « introuvable »',
      }),
    ).toBeVisible();
    const clearButtons = screen.getAllByRole('button', {
      name: 'Effacer la recherche',
    });
    expect(clearButtons).toHaveLength(2);
    fireEvent.click(clearButtons[1]!);

    expect(replaceMock).toHaveBeenCalledWith('/accounts?status=archived', {
      scroll: false,
    });
    expect(screen.getByTestId('accounts-register-transition')).toHaveAttribute(
      'aria-busy',
      'true',
    );
  });

  it('removes obscured register links from keyboard navigation while pending', async () => {
    const { AccountsListInteractiveRegion } =
      await import('./accounts-list-interactive-region');
    render(
      <AccountsListInteractiveRegion
        activeCount={7}
        archivedCount={2}
        searchQuery=""
        showsArchivedAccounts={false}
      >
        <button>Compte courant</button>
      </AccountsListInteractiveRegion>,
    );

    fireEvent.change(
      screen.getByRole('searchbox', { name: 'Rechercher un compte' }),
      { target: { value: 'pea' } },
    );
    fireEvent.click(screen.getByRole('button', { name: 'Rechercher' }));

    expect(screen.getByText('Compte courant').parentElement).toHaveAttribute(
      'inert',
    );
    expect(screen.getByText('Compte courant').parentElement).toHaveAttribute(
      'aria-hidden',
      'true',
    );
  });

  it('searches through a soft URL transition and keeps the register in place', async () => {
    const { AccountsListInteractiveRegion } =
      await import('./accounts-list-interactive-region');
    render(
      <AccountsListInteractiveRegion
        activeCount={7}
        archivedCount={2}
        searchQuery=""
        showsArchivedAccounts
      >
        <div>Registre courant</div>
      </AccountsListInteractiveRegion>,
    );

    const searchbox = screen.getByRole('searchbox', {
      name: 'Rechercher un compte',
    });
    fireEvent.change(searchbox, { target: { value: '  Linxea  ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Rechercher' }));

    expect(replaceMock).toHaveBeenCalledWith(
      '/accounts?status=archived&search=Linxea',
      { scroll: false },
    );
    expect(searchbox).toHaveValue('  Linxea  ');
    expect(screen.getByText('Registre courant')).toBeVisible();
    expect(screen.getByTestId('accounts-register-transition')).toHaveAttribute(
      'aria-busy',
      'true',
    );
    expect(screen.getAllByTestId('account-register-row-skeleton')).toHaveLength(
      5,
    );
  });

  it('clears the search through a soft transition without losing status', async () => {
    const { AccountsListInteractiveRegion } =
      await import('./accounts-list-interactive-region');
    render(
      <AccountsListInteractiveRegion
        activeCount={7}
        archivedCount={2}
        searchQuery="linxea"
        showsArchivedAccounts
      >
        <div>Registre filtré</div>
      </AccountsListInteractiveRegion>,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Effacer la recherche' }),
    );

    expect(replaceMock).toHaveBeenCalledWith('/accounts?status=archived', {
      scroll: false,
    });
    expect(
      screen.getByRole('searchbox', { name: 'Rechercher un compte' }),
    ).toHaveValue('');
    expect(screen.getByTestId('accounts-register-transition')).toHaveAttribute(
      'aria-busy',
      'true',
    );
  });
});
