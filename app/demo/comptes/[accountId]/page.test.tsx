import { render, screen } from '@testing-library/react';

import DemoAccountPage from './page';

jest.mock(
  '@/app/accounts/[accountId]/_components/account-analysis-section',
  () => ({
    AccountAnalysisSectionView: () => (
      <div role="img" aria-label="Évolution du compte fictif" />
    ),
  }),
);
jest.mock('@/app/accounts/[accountId]/_components/positions-section', () => ({
  PositionsSection: ({ positions }: { positions: { label: string }[] }) => (
    <div>
      {positions.map((position) => (
        <p key={position.label}>{position.label}</p>
      ))}
    </div>
  ),
}));
jest.mock(
  '@/app/accounts/[accountId]/_components/transactions-section',
  () => ({
    TransactionsSection: ({
      transactions,
    }: {
      transactions: { description: string }[];
    }) => (
      <div>
        {transactions.map((transaction) => (
          <p key={transaction.description}>{transaction.description}</p>
        ))}
      </div>
    ),
  }),
);
jest.mock('@/app/accounts/[accountId]/_components/valuations-section', () => ({
  ValuationHistorySection: () => <h2>Historique des valorisations</h2>,
}));
jest.mock('@/app/accounts/[accountId]/_tax/account-fiscal-card', () => ({
  AccountFiscalCard: () => <h2>Données fiscales</h2>,
}));

jest.mock('next/navigation', () => ({
  usePathname: () => '/demo/comptes/demo-pea',
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ replace: jest.fn() }),
  notFound: () => {
    throw new Error('NOT_FOUND');
  },
}));
jest.mock('@/components/app/legal-acceptance-gate', () => ({
  LegalAcceptanceGate: () => null,
}));
jest.mock('@/components/auth/sign-out-button', () => ({
  SignOutButton: () => null,
}));

describe('DemoAccountPage', () => {
  it('shows the real account layout with fictional positions and section links', async () => {
    render(
      await DemoAccountPage({
        params: Promise.resolve({ accountId: 'demo-pea' }),
      }),
    );

    expect(
      screen.getByRole('heading', { name: 'PEA Bourse Direct' }),
    ).toBeVisible();
    expect(screen.getByRole('tab', { name: 'Opérations' })).toHaveAttribute(
      'href',
      '/demo/comptes/demo-pea?tab=transactions',
    );
    expect(screen.getByRole('tab', { name: 'Valorisations' })).toHaveAttribute(
      'href',
      '/demo/comptes/demo-pea?tab=valuations',
    );
    expect(screen.getByRole('img', { name: /évolution/i })).toBeVisible();
    expect(screen.getByText('ETF MSCI World')).toBeVisible();
  });

  it('shows operations on the selected demo tab', async () => {
    render(
      await DemoAccountPage({
        params: Promise.resolve({ accountId: 'demo-pea' }),
        searchParams: Promise.resolve({ tab: 'transactions' }),
      }),
    );
    expect(await screen.findByText('Achat ETF MSCI World')).toBeVisible();
  });

  it('uses the real valuation and fiscal tab destinations', async () => {
    const { unmount } = render(
      await DemoAccountPage({
        params: Promise.resolve({ accountId: 'demo-pea' }),
        searchParams: Promise.resolve({ tab: 'valuations' }),
      }),
    );
    expect(
      await screen.findByRole('heading', {
        name: 'Historique des valorisations',
      }),
    ).toBeVisible();
    unmount();

    render(
      await DemoAccountPage({
        params: Promise.resolve({ accountId: 'demo-pea' }),
        searchParams: Promise.resolve({ tab: 'fiscal' }),
      }),
    );
    expect(
      await screen.findByRole('heading', { name: 'Données fiscales' }),
    ).toBeVisible();
  });

  it('rejects an account identifier absent from the fictional dataset', async () => {
    await expect(
      DemoAccountPage({
        params: Promise.resolve({ accountId: 'real-account-id' }),
      }),
    ).rejects.toThrow('NOT_FOUND');
  });
});
