import { describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import type * as AccountsEmptyStateModule from './accounts-empty-state';

jest.mock('../add-portfolio-account-dialog', () => ({
  AddPortfolioAccountDialog: () => <button>Ajouter un compte</button>,
}));

const DEFAULT_PROPS = {
  hasSearchQuery: false,
  portfolioAccountLimitReached: false,
  searchQuery: '',
  showsArchivedAccounts: false,
};

describe('AccountsEmptyState', () => {
  it('offers account creation only in the first-run active state', () => {
    const { AccountsEmptyState } = jest.requireActual<{
      AccountsEmptyState: typeof AccountsEmptyStateModule.AccountsEmptyState;
    }>('./accounts-empty-state');
    render(<AccountsEmptyState {...DEFAULT_PROPS} />);

    expect(
      screen.getByRole('heading', {
        name: 'Aucun compte créé pour le moment',
      }),
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Ajouter un compte' }),
    ).toBeVisible();
    expect(
      screen.queryByRole('link', { name: 'Effacer la recherche' }),
    ).not.toBeInTheDocument();
  });

  it('keeps the archived empty state neutral and action-free', () => {
    const { AccountsEmptyState } = jest.requireActual<{
      AccountsEmptyState: typeof AccountsEmptyStateModule.AccountsEmptyState;
    }>('./accounts-empty-state');
    render(<AccountsEmptyState {...DEFAULT_PROPS} showsArchivedAccounts />);

    expect(
      screen.getByRole('heading', { name: 'Aucun compte archivé' }),
    ).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'Ajouter un compte' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'Effacer la recherche' }),
    ).not.toBeInTheDocument();
  });

  it('names the unmatched query and provides the only search reset', () => {
    const { AccountsEmptyState } = jest.requireActual<{
      AccountsEmptyState: typeof AccountsEmptyStateModule.AccountsEmptyState;
    }>('./accounts-empty-state');
    render(
      <AccountsEmptyState
        {...DEFAULT_PROPS}
        hasSearchQuery
        searchQuery="Linxea"
        showsArchivedAccounts
      />,
    );

    expect(
      screen.getByRole('heading', {
        name: 'Aucun compte ne correspond à « Linxea »',
      }),
    ).toBeVisible();
    expect(
      screen.getByRole('link', { name: 'Effacer la recherche' }),
    ).toHaveAttribute('href', '/accounts?status=archived');
    expect(
      screen.queryByRole('button', { name: 'Ajouter un compte' }),
    ).not.toBeInTheDocument();
  });
});
