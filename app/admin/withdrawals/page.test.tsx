import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
const requireAdmin = jest.fn<() => Promise<unknown>>();
const list = jest.fn<(input: unknown) => Promise<unknown>>();
jest.mock('@/lib/auth/app-shell-runtime', () => ({
  requireAuthenticatedAdminAppUser: requireAdmin,
}));
jest.mock('@/lib/billing/admin-withdrawal-repository', () => ({
  listAdminWithdrawals: list,
}));
jest.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NOT_FOUND');
  },
}));
jest.mock('@/components/app/app-shell', () => ({
  AppShell: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
jest.mock('@/components/app/app-page', () => ({
  AppPage: ({ children }: { children: ReactNode }) => <main>{children}</main>,
}));
jest.mock('./withdrawal-filters-form', () => ({
  WithdrawalFiltersForm: () => <div>Filtres</div>,
}));
jest.mock('./withdrawal-refresh-button', () => ({
  WithdrawalRefreshButton: () => <button>Actualiser le suivi</button>,
}));
describe('admin withdrawals page', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    requireAdmin.mockResolvedValue({ role: 'ADMIN' });
    list.mockResolvedValue({ items: [], nextCursor: null });
  });
  it('checks admin access before reading any declarations', async () => {
    requireAdmin.mockRejectedValue(new Error('FORBIDDEN'));
    const { default: Page } = await import('./page');
    await expect(Page({})).rejects.toThrow('FORBIDDEN');
    expect(list).not.toHaveBeenCalled();
  });
  it('renders a global empty history with validated filters', async () => {
    const { default: Page } = await import('./page');
    render(
      await Page({
        searchParams: Promise.resolve({
          status: 'MANUAL_REVIEW',
          attention: '1',
          q: ' Camille ',
        }),
      }),
    );
    expect(
      screen.getByRole('heading', { name: 'Rétractations', level: 1 }),
    ).toBeInTheDocument();
    expect(list).toHaveBeenCalledWith({
      status: 'MANUAL_REVIEW',
      attention: true,
      query: 'Camille',
    });
    expect(
      screen.getByText('Aucune rétractation à afficher.'),
    ).toBeInTheDocument();
  });
  it('rejects malformed filters without fetching receipts', async () => {
    const { default: Page } = await import('./page');
    await expect(
      Page({ searchParams: Promise.resolve({ userId: 'user-1' }) }),
    ).rejects.toThrow('NOT_FOUND');
    expect(list).not.toHaveBeenCalled();
  });
  it('keeps both identities and the search across older-page navigation', async () => {
    list.mockResolvedValue({ items: [], nextCursor: 'next-cursor' });
    const { default: Page } = await import('./page');
    render(
      await Page({
        searchParams: Promise.resolve({
          userId: 'user-1',
          profileId: 'profile-1',
          q: 'Camille',
        }),
      }),
    );
    expect(
      screen.getByRole('link', { name: 'Demandes plus anciennes' }),
    ).toHaveAttribute(
      'href',
      '/admin/withdrawals?q=Camille&userId=user-1&profileId=profile-1&after=next-cursor',
    );
  });
});
