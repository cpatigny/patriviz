import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';

import { ACCOUNT_DETAIL_TAB_VALUES } from './account-detail-tab-values';

jest.mock('next/navigation', () => ({
  usePathname: () => '/accounts/account-id',
  useRouter: () => ({
    replace: jest.fn(),
  }),
  useSearchParams: () => new URLSearchParams('opPage=2'),
}));

describe('AccountDetailNavigation', () => {
  it('renders the default positions tab immediately without an intermediate skeleton', async () => {
    const { AccountDetailNavigation } =
      await import('./account-detail-navigation');
    const { container } = render(
      <AccountDetailNavigation
        activePanel={<section>Supports panel</section>}
        accountKind="PEA"
        initialTab={ACCOUNT_DETAIL_TAB_VALUES.positions}
      />,
    );

    expect(screen.getByRole('tab', { name: 'Supports' })).toBeVisible();
    expect(screen.getByText('Supports panel')).toBeInTheDocument();
    expect(container.querySelector('[data-slot="skeleton"]')).toBeNull();
  });

  it('renders the URL-selected operations tab immediately on first paint', async () => {
    const { AccountDetailNavigation } =
      await import('./account-detail-navigation');

    render(
      <AccountDetailNavigation
        activePanel={<section>Transactions panel</section>}
        accountKind="PEA"
        initialTab={ACCOUNT_DETAIL_TAB_VALUES.transactions}
      />,
    );

    expect(screen.getByRole('tab', { name: 'Opérations' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(
      screen.getByRole('tabpanel', { name: 'Opérations' }),
    ).toHaveTextContent('Transactions panel');
    expect(screen.getByRole('tab', { name: 'Supports' })).toHaveAttribute(
      'aria-selected',
      'false',
    );
  });

  it('uses banking labels for single-balance savings tabs', async () => {
    const { AccountDetailNavigation } =
      await import('./account-detail-navigation');

    render(
      <AccountDetailNavigation
        activePanel={<section>Mouvements panel</section>}
        accountKind="LIVRET_A"
        initialTab={ACCOUNT_DETAIL_TAB_VALUES.transactions}
      />,
    );

    expect(screen.getByRole('tab', { name: 'Soldes' })).toBeVisible();
    expect(screen.getByRole('tab', { name: 'Mouvements' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByRole('tab', { name: 'Soldes relevés' })).toBeVisible();
    expect(
      screen.getByRole('tabpanel', { name: 'Mouvements' }),
    ).toHaveTextContent('Mouvements panel');
  });

  it('keeps the fiscal destination available through the shared navigation for eligible accounts', async () => {
    const { AccountDetailNavigation } =
      await import('./account-detail-navigation');

    render(
      <AccountDetailNavigation
        activePanel={<section>Fiscalité du compte</section>}
        accountKind="PEA"
        initialTab={ACCOUNT_DETAIL_TAB_VALUES.fiscal}
      />,
    );

    expect(screen.getByRole('tab', { name: 'Fiscalité' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('marks the clicked tab active while the server navigation is pending', async () => {
    const { AccountDetailNavigation } =
      await import('./account-detail-navigation');

    render(
      <AccountDetailNavigation
        activePanel={<section>Supports panel</section>}
        accountKind="PEA"
        initialTab={ACCOUNT_DETAIL_TAB_VALUES.positions}
      />,
    );

    fireEvent.click(screen.getByRole('tab', { name: 'Valorisations' }));

    expect(screen.getByRole('tab', { name: 'Valorisations' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByRole('tab', { name: 'Supports' })).toHaveAttribute(
      'aria-selected',
      'false',
    );
    expect(
      screen.getByRole('tabpanel', { name: 'Valorisations' }),
    ).toHaveAttribute('aria-busy', 'true');
    expect(
      document.querySelector('[data-account-detail-active-panel]'),
    ).toHaveAttribute('aria-hidden', 'true');
    expect(
      document.querySelector('[data-account-detail-active-panel]'),
    ).toHaveAttribute('inert', '');
    expect(document.querySelector('[data-slot="skeleton"]')).not.toBeNull();
  });
});
