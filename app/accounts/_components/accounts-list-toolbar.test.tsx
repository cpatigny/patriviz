import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { AccountsListToolbar } from './accounts-list-toolbar';

describe('AccountsListToolbar', () => {
  it('preserves search while changing status and exposes an explicit reset', () => {
    render(
      <AccountsListToolbar
        activeCount={7}
        archivedCount={2}
        searchQuery="linxea"
        showsArchivedAccounts={false}
      />,
    );

    expect(
      screen.getByRole('searchbox', { name: 'Rechercher un compte' }),
    ).toHaveValue('linxea');
    const activeStatusLink = screen.getByRole('link', { name: /actifs 7/i });
    const archivedStatusLink = screen.getByRole('link', {
      name: /archivés 2/i,
    });
    expect(activeStatusLink).toHaveAttribute('role', 'link');
    expect(archivedStatusLink).toHaveAttribute('role', 'link');
    expect(screen.queryAllByRole('tab')).toHaveLength(0);
    expect(archivedStatusLink).toHaveAttribute(
      'href',
      '/accounts?status=archived&search=linxea',
    );
    expect(
      screen.getByRole('link', { name: 'Effacer la recherche' }),
    ).toHaveAttribute('href', '/accounts');
  });

  it('submits an archived search with GET and without carrying a page number', () => {
    const { container } = render(
      <AccountsListToolbar
        activeCount={7}
        archivedCount={2}
        searchQuery="linxea"
        showsArchivedAccounts
      />,
    );

    const searchForm = screen.getByRole('search');
    expect(searchForm).toHaveAttribute('action', '/accounts');
    expect(searchForm).toHaveAttribute('method', 'get');
    expect(container.querySelector('input[name="status"]')).toHaveValue(
      'archived',
    );
    expect(container.querySelector('input[name="page"]')).toBeNull();
    expect(
      screen.getByRole('link', { name: 'Effacer la recherche' }),
    ).toHaveAttribute('href', '/accounts?status=archived');
  });
});
