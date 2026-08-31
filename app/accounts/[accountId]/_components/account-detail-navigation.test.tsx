import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';

import { ACCOUNT_DETAIL_TAB_VALUES } from './account-detail-tab-values';

const searchParams = new URLSearchParams('opPage=2');
const replaceMock = jest.fn();
const mockRouter = { replace: replaceMock };

jest.mock('next/navigation', () => ({
  usePathname: () => '/accounts/account-id',
  useSearchParams: () => searchParams,
  useRouter: () => mockRouter,
}));

describe('AccountDetailNavigation', () => {
  beforeEach(() => {
    replaceMock.mockClear();
    window.history.replaceState(null, '', '/accounts/account-id');
  });

  it.each(['#tax-assumptions', '#tax-history'])(
    'resolves legacy %s through the eligible fiscal tab',
    async (hash) => {
      const { AccountDetailNavigation } =
        await import('./account-detail-navigation');
      window.history.replaceState(
        null,
        '',
        `/accounts/account-id?opPage=2${hash}`,
      );
      render(
        <AccountDetailNavigation
          accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
          activePanel={<section>Supports actifs</section>}
          initialTab={ACCOUNT_DETAIL_TAB_VALUES.positions}
        />,
      );
      expect(replaceMock).toHaveBeenCalledWith(
        `/accounts/account-id?opPage=2&tab=fiscal${hash}`,
      );
    },
  );

  it('does not reinterpret legacy fiscal hashes for unsupported accounts', async () => {
    const { AccountDetailNavigation } =
      await import('./account-detail-navigation');
    window.history.replaceState(
      null,
      '',
      '/accounts/account-id#tax-assumptions',
    );
    render(
      <AccountDetailNavigation
        accountKind={PORTFOLIO_ACCOUNT_KINDS.livretA}
        activePanel={<section>Soldes actifs</section>}
        initialTab={ACCOUNT_DETAIL_TAB_VALUES.positions}
      />,
    );
    expect(replaceMock).not.toHaveBeenCalled();
  });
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
    const tablist = screen.getByRole('tablist', {
      name: 'Sections du compte',
    });

    expect(
      screen.getByRole('navigation', { name: 'Sections du compte' }),
    ).toBeVisible();
    expect(tablist).toBeVisible();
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
    expect(screen.getByRole('tab', { name: 'Opérations' })).not.toHaveAttribute(
      'aria-controls',
    );
    expect(
      screen.getByRole('button', { name: 'Section : Supports' }),
    ).toBeVisible();
  });

  it('uses roving focus for the named desktop tablist', async () => {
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
    const operations = screen.getByRole('tab', { name: 'Opérations' });

    expect(supports).toHaveAttribute('tabindex', '0');
    expect(operations).toHaveAttribute('tabindex', '-1');

    supports.focus();
    fireEvent.keyDown(supports, { key: 'ArrowRight' });

    expect(operations).toHaveFocus();

    fireEvent.keyDown(operations, { key: 'End' });

    expect(screen.getByRole('tab', { name: 'Fiscalité' })).toHaveFocus();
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

  it('activates the arrow-focused tab with Space and exposes pending content', async () => {
    const { AccountDetailNavigation } =
      await import('./account-detail-navigation');
    render(
      <AccountDetailNavigation
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        activePanel={<button>Existing action</button>}
        initialTab={ACCOUNT_DETAIL_TAB_VALUES.positions}
      />,
    );
    const supports = screen.getByRole('tab', { name: 'Supports' });
    const operations = screen.getByRole('tab', { name: 'Opérations' });
    supports.focus();
    fireEvent.keyDown(supports, { key: 'ArrowRight' });
    expect(operations).toHaveFocus();
    expect(operations).toHaveAttribute('aria-selected', 'false');
    fireEvent.keyDown(operations, { key: ' ', ctrlKey: true });
    expect(operations).toHaveAttribute('aria-selected', 'false');
    expect(fireEvent.keyDown(operations, { key: ' ' })).toBe(false);
    expect(operations).toHaveAttribute('aria-selected', 'true');
    expect(
      screen.getByRole('status', { name: 'Opérations en chargement' }),
    ).toBeVisible();
    expect(
      document.querySelector('[data-account-detail-active-panel]'),
    ).toHaveAttribute('inert');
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

  it('preserves the distinct positions and history pending geometries', async () => {
    const { AccountDetailNavigation } =
      await import('./account-detail-navigation');
    const view = render(
      <AccountDetailNavigation
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        activePanel={<section>Supports actifs</section>}
        initialTab={ACCOUNT_DETAIL_TAB_VALUES.positions}
      />,
    );

    fireEvent.click(screen.getByRole('tab', { name: 'Opérations' }));

    const operationsSkeleton = screen.getByRole('status', {
      name: 'Opérations en chargement',
    });

    expect(operationsSkeleton.querySelector('.divide-y')).toBeInTheDocument();
    expect(
      operationsSkeleton.querySelectorAll('[data-slot="skeleton"]'),
    ).toHaveLength(27);

    view.rerender(
      <AccountDetailNavigation
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        activePanel={<section>Opérations actives</section>}
        initialTab={ACCOUNT_DETAIL_TAB_VALUES.transactions}
      />,
    );
    fireEvent.click(screen.getByRole('tab', { name: 'Supports' }));

    const positionsSkeleton = screen.getByRole('status', {
      name: 'Supports en chargement',
    });

    expect(
      positionsSkeleton.querySelectorAll('[data-slot="skeleton"]'),
    ).toHaveLength(21);
    expect(
      positionsSkeleton.querySelector('[class*="min-[70rem]:grid-cols"]'),
    ).toBeInTheDocument();

    view.rerender(
      <AccountDetailNavigation
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        activePanel={<section>Supports actifs</section>}
        initialTab={ACCOUNT_DETAIL_TAB_VALUES.positions}
      />,
    );
    fireEvent.click(screen.getByRole('tab', { name: 'Valorisations' }));

    const valuationsSkeleton = screen.getByRole('status', {
      name: 'Valorisations en chargement',
    });

    expect(
      valuationsSkeleton.querySelectorAll('[data-slot="skeleton"]'),
    ).toHaveLength(22);
    expect(
      valuationsSkeleton.querySelector('[class*="w-48"]'),
    ).toBeInTheDocument();
  });

  it('cancels a pending destination when the confirmed section is selected again', async () => {
    const { AccountDetailNavigation } =
      await import('./account-detail-navigation');

    render(
      <AccountDetailNavigation
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        activePanel={<button type="button">Action existante</button>}
        initialTab={ACCOUNT_DETAIL_TAB_VALUES.positions}
      />,
    );

    fireEvent.click(screen.getByRole('tab', { name: 'Valorisations' }));

    expect(screen.getByRole('status')).toHaveAccessibleName(
      'Valorisations en chargement',
    );

    fireEvent.click(screen.getByRole('tab', { name: 'Supports' }));

    expect(
      screen.getByRole('button', { name: 'Section : Supports' }),
    ).toBeVisible();
    expect(screen.queryByRole('status')).toBeNull();
    expect(
      document.querySelector('[data-account-detail-active-panel]'),
    ).not.toHaveAttribute('aria-hidden', 'true');
    expect(
      document.querySelector('[data-account-detail-active-panel]'),
    ).not.toHaveAttribute('inert', '');
  });

  it('keeps focus stable when a phone selector destination becomes pending and then confirms', async () => {
    const { AccountDetailNavigation } =
      await import('./account-detail-navigation');
    const view = render(
      <AccountDetailNavigation
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        activePanel={<button type="button">Action existante</button>}
        initialTab={ACCOUNT_DETAIL_TAB_VALUES.positions}
      />,
    );
    const trigger = screen.getByRole('button', { name: 'Section : Supports' });

    trigger.focus();
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(screen.getByRole('link', { name: 'Opérations' }));

    expect(
      screen.getByRole('button', { name: 'Section : Opérations' }),
    ).toHaveFocus();
    expect(
      screen.getByRole('button', { name: 'Section : Opérations' }),
    ).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByRole('status')).toHaveAccessibleName(
      'Opérations en chargement',
    );
    expect(
      document.querySelector('[data-account-detail-active-panel]'),
    ).toHaveAttribute('inert', '');

    view.rerender(
      <AccountDetailNavigation
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        activePanel={<section>Opérations actives</section>}
        initialTab={ACCOUNT_DETAIL_TAB_VALUES.transactions}
      />,
    );

    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.getByText('Opérations actives')).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Section : Opérations' }),
    ).toHaveFocus();

    const operationsTrigger = screen.getByRole('button', {
      name: 'Section : Opérations',
    });
    fireEvent.click(operationsTrigger);
    expect(operationsTrigger).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(screen.getByRole('link', { name: 'Valorisations' }));

    expect(
      screen.getByRole('button', { name: 'Section : Valorisations' }),
    ).toHaveAttribute('aria-expanded', 'false');
  });
});
