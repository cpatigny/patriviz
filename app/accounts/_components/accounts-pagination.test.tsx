import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { AccountsPagination } from './accounts-pagination';

describe('AccountsPagination', () => {
  it('preserves archived search state in previous and page links', () => {
    render(
      <AccountsPagination
        currentPage={2}
        pageCount={5}
        searchQuery="pea"
        showsArchivedAccounts
      />,
    );

    expect(
      screen.getByRole('link', { name: 'Page précédente' }),
    ).toHaveAttribute('href', '/accounts?status=archived&search=pea');
    expect(screen.getByRole('link', { name: 'Page 3' })).toHaveAttribute(
      'href',
      '/accounts?status=archived&search=pea&page=3',
    );
  });

  it('keeps boundary controls disabled and the current ellipsis window intact', () => {
    render(
      <AccountsPagination
        currentPage={1}
        pageCount={8}
        searchQuery=""
        showsArchivedAccounts={false}
      />,
    );

    expect(
      screen.queryByRole('link', { name: 'Page précédente' }),
    ).not.toBeInTheDocument();
    expect(screen.getByLabelText('Page précédente')).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    expect(screen.getByRole('link', { name: 'Page 8' })).toHaveAttribute(
      'href',
      '/accounts?page=8',
    );
    expect(screen.getByText('Plus de pages')).toBeInTheDocument();
  });
});
