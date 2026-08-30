import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';

import { ACCOUNT_DETAIL_TAB_VALUES } from './account-detail-tab-values';

const searchParams = new URLSearchParams('opPage=2');

jest.mock('next/navigation', () => ({
  usePathname: () => '/accounts/account-id',
  useSearchParams: () => searchParams,
}));

describe('AccountDetailNavigation', () => {
  it('exposes direct eligible destinations with stable tab and panel relationships', async () => {
    const { AccountDetailNavigation } =
      await import('./account-detail-navigation');

    render(
      <AccountDetailNavigation
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        activePanel={<section>Supports actifs</section>}
        initialTab={ACCOUNT_DETAIL_TAB_VALUES.positions}
      />,
    );

    const supports = screen.getByRole('tab', { name: 'Supports' });
    const fiscal = screen.getByRole('tab', { name: 'Fiscalité' });
    const panel = screen.getByRole('tabpanel', { name: 'Supports' });

    expect(
      screen.getByRole('navigation', { name: 'Sections du compte' }),
    ).toBeVisible();
    expect(supports).toHaveAttribute('id', 'account-section-tab-positions');
    expect(supports).toHaveAttribute(
      'aria-controls',
      'account-section-panel-positions',
    );
    expect(fiscal).toHaveAttribute(
      'href',
      '/accounts/account-id?opPage=2&tab=fiscal',
    );
    expect(panel).toHaveAttribute('id', 'account-section-panel-positions');
    expect(panel).toHaveAttribute(
      'aria-labelledby',
      'account-section-tab-positions',
    );
    expect(
      screen.getByRole('button', { name: 'Section : Supports' }),
    ).toBeVisible();
  });

  it('omits fiscal navigation for unsupported account kinds', async () => {
    const { AccountDetailNavigation } =
      await import('./account-detail-navigation');

    render(
      <AccountDetailNavigation
        accountKind={PORTFOLIO_ACCOUNT_KINDS.livretA}
        activePanel={<section>Soldes actifs</section>}
        initialTab={ACCOUNT_DETAIL_TAB_VALUES.positions}
      />,
    );

    expect(screen.queryByRole('tab', { name: 'Fiscalité' })).toBeNull();
  });

  it('keeps modified clicks native and exposes an inert scoped skeleton for primary navigation', async () => {
    const { AccountDetailNavigation } =
      await import('./account-detail-navigation');

    render(
      <AccountDetailNavigation
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        activePanel={<button type="button">Action existante</button>}
        initialTab={ACCOUNT_DETAIL_TAB_VALUES.positions}
      />,
    );

    const valuations = screen.getByRole('tab', { name: 'Valorisations' });

    fireEvent.click(valuations, { ctrlKey: true });

    expect(screen.getByRole('tab', { name: 'Supports' })).toHaveAttribute(
      'aria-selected',
      'true',
    );

    fireEvent.click(valuations);

    expect(valuations).toHaveAttribute('aria-selected', 'true');
    expect(
      screen.getByRole('button', { name: 'Section : Valorisations' }),
    ).toBeVisible();
    expect(
      screen.getByRole('tabpanel', { name: 'Valorisations' }),
    ).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('status')).toHaveAccessibleName(
      'Valorisations en chargement',
    );
    expect(
      document.querySelector('[data-account-detail-active-panel]'),
    ).toHaveAttribute('aria-hidden', 'true');
    expect(
      document.querySelector('[data-account-detail-active-panel]'),
    ).toHaveAttribute('inert', '');
  });
});
