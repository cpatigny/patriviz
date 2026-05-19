import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';

const routerPushMock = jest.fn();
let currentSearchParams = new URLSearchParams();

jest.mock('next/navigation', () => ({
  usePathname: () => '/admin/accounts',
  useRouter: () => ({
    push: routerPushMock,
  }),
  useSearchParams: () => currentSearchParams,
}));

describe('AdminUsersSearchForm', () => {
  beforeEach(() => {
    routerPushMock.mockReset();
    currentSearchParams = new URLSearchParams();
  });

  it('updates its own search parameter without submitting the page form', async () => {
    currentSearchParams = new URLSearchParams('userQ=viewer&userPage=3');
    const { AdminUsersSearchForm } = await import('./admin-users-search-form');

    render(
      <AdminUsersSearchForm
        pageParam="adminPage"
        placeholder="Rechercher par e-mail ou nom"
        queryParam="adminQ"
        searchQuery=""
      />,
    );

    fireEvent.change(screen.getByRole('searchbox', { name: 'Recherche' }), {
      target: { value: 'owner@example.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Rechercher' }));

    expect(routerPushMock).toHaveBeenCalledWith(
      '/admin/accounts?userQ=viewer&userPage=3&adminQ=owner%40example.com',
      { scroll: false },
    );
  });

  it('clears its page and query parameters when searching empty text', async () => {
    currentSearchParams = new URLSearchParams('adminQ=owner&adminPage=2');
    const { AdminUsersSearchForm } = await import('./admin-users-search-form');

    render(
      <AdminUsersSearchForm
        pageParam="adminPage"
        placeholder="Rechercher par e-mail ou nom"
        queryParam="adminQ"
        searchQuery="owner"
      />,
    );

    fireEvent.change(screen.getByRole('searchbox', { name: 'Recherche' }), {
      target: { value: ' ' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Rechercher' }));

    expect(routerPushMock).toHaveBeenCalledWith('/admin/accounts', {
      scroll: false,
    });
  });
});
