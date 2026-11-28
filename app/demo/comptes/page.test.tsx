import { render, screen } from '@testing-library/react';

import DemoAccountsPage from './page';

jest.mock('next/navigation', () => ({
  usePathname: () => '/demo/comptes',
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ replace: jest.fn() }),
}));
jest.mock('@/components/app/legal-acceptance-gate', () => ({
  LegalAcceptanceGate: () => null,
}));
jest.mock('@/components/auth/sign-out-button', () => ({
  SignOutButton: () => null,
}));
jest.mock('@/app/accounts/delete-portfolio-account-button', () => ({
  DeletePortfolioAccountButton: () => null,
}));
jest.mock('@/app/accounts/restore-portfolio-account-button', () => ({
  RestorePortfolioAccountButton: () => null,
}));
jest.mock('@/app/accounts/_components/accounts-empty-state', () => ({
  AccountsEmptyState: () => null,
}));

describe('DemoAccountsPage', () => {
  it('shows fictional accounts with links to their demo details', async () => {
    render(await DemoAccountsPage());

    expect(screen.getByRole('heading', { name: 'Vos comptes' })).toBeVisible();
    expect(
      screen.getByRole('link', { name: /Ouvrir PEA Bourse Direct/u }),
    ).toHaveAttribute('href', '/demo/comptes/demo-pea');
    expect(screen.getAllByText(/331.*500/u).length).toBeGreaterThan(0);
  });

  it('filters the shared register without leaving the demo', async () => {
    render(
      await DemoAccountsPage({
        searchParams: Promise.resolve({ search: 'PEA' }),
      }),
    );
    expect(
      screen.getByRole('link', { name: /Ouvrir PEA Bourse Direct/u }),
    ).toHaveAttribute('href', '/demo/comptes/demo-pea');
    expect(
      screen.queryByRole('link', { name: /Ouvrir CTO Fortuneo/u }),
    ).toBeNull();
  });
});
