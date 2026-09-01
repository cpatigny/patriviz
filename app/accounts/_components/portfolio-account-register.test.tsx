import { describe, expect, it, jest } from '@jest/globals';
import { render, screen, within } from '@testing-library/react';

import {
  PORTFOLIO_ACCOUNT_CATEGORIES,
  PORTFOLIO_ACCOUNT_KINDS,
} from '@/lib/constants/portfolio';
import type { PortfolioAccountSummary } from '@/lib/types/portfolio';

import type { PortfolioAccountCardMetrics } from '../_services/accounts-list-server-data';
import type * as PortfolioAccountRegisterModule from './portfolio-account-register';

jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: jest.fn(),
    refresh: jest.fn(),
  }),
}));

jest.mock('../actions', () => ({
  deletePortfolioAccountAction: jest.fn(),
  restorePortfolioAccountAction: jest.fn(),
}));

const OBSERVED_AT = new Date('2026-05-02T12:00:00.000Z');

function createAccount(
  overrides: Partial<PortfolioAccountSummary>,
): PortfolioAccountSummary {
  return {
    createdAt: new Date('2025-01-01T12:00:00.000Z'),
    currency: 'EUR',
    id: 'account-pea',
    institution: 'Banque Patrimoniale',
    isArchived: false,
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    name: 'PEA Principal',
    openedAt: new Date('2024-01-15T12:00:00.000Z'),
    perContributionDeductibility: null,
    taxExitMode: null,
    updatedAt: OBSERVED_AT,
    ...overrides,
  };
}

function createMetrics(
  overrides: Partial<PortfolioAccountCardMetrics> = {},
): PortfolioAccountCardMetrics {
  return {
    latestTotalValue: '12500.00',
    latestValuedAt: OBSERVED_AT,
    unrealizedGainLossAmount: '400.00',
    unrealizedGainLossRate: 0.033,
    ...overrides,
  };
}

describe('PortfolioAccountRegister', () => {
  it('keeps a date-only valuation on 2 May in a west-of-UTC process timezone', () => {
    const originalTimeZone = process.env.TZ;
    process.env.TZ = 'America/New_York';

    try {
      const { PortfolioAccountRegister } = jest.requireActual<{
        PortfolioAccountRegister: typeof PortfolioAccountRegisterModule.PortfolioAccountRegister;
      }>('./portfolio-account-register');

      render(
        <PortfolioAccountRegister
          accountGroups={[
            {
              accounts: [createAccount({})],
              category: PORTFOLIO_ACCOUNT_CATEGORIES.investment,
              latestTotalValue: '12500.00',
              totalAccountCount: 1,
            },
          ]}
          accountMetrics={
            new Map([
              [
                'account-pea',
                createMetrics({
                  latestValuedAt: new Date('2026-05-02T00:00:00.000Z'),
                }),
              ],
            ])
          }
          archivedAccountLinkedDataCounts={new Map()}
          showsArchivedAccounts={false}
        />,
      );

      expect(screen.getByText('Valorisé au 2 mai 2026')).toBeVisible();
    } finally {
      if (originalTimeZone === undefined) {
        delete process.env.TZ;
      } else {
        process.env.TZ = originalTimeZone;
      }
    }
  });

  it('uses the accent interaction state and complete reduced-motion arrow contract', () => {
    const { PortfolioAccountRegister } = jest.requireActual<{
      PortfolioAccountRegister: typeof PortfolioAccountRegisterModule.PortfolioAccountRegister;
    }>('./portfolio-account-register');

    render(
      <PortfolioAccountRegister
        accountGroups={[
          {
            accounts: [createAccount({})],
            category: PORTFOLIO_ACCOUNT_CATEGORIES.investment,
            latestTotalValue: '12500.00',
            totalAccountCount: 1,
          },
        ]}
        accountMetrics={new Map([['account-pea', createMetrics()]])}
        archivedAccountLinkedDataCounts={new Map()}
        showsArchivedAccounts={false}
      />,
    );

    const rowLink = screen.getByRole('link', {
      name: 'Ouvrir PEA Principal',
    });
    const accountListItem = rowLink.closest('li');
    const registerSurface = accountListItem?.parentElement?.parentElement;

    expect(registerSurface).toHaveClass(
      'border-0',
      'bg-transparent',
      'sm:overflow-hidden',
      'sm:rounded-2xl',
      'sm:border',
      'sm:bg-card',
    );
    expect(accountListItem).toHaveClass(
      'overflow-hidden',
      'rounded-2xl',
      'border',
      'bg-card',
      'sm:rounded-none',
      'sm:border-0',
      'sm:border-b',
    );
    expect(rowLink).toHaveClass(
      'grid-cols-[minmax(0,1fr)_2.75rem]',
      'sm:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)_2.75rem]',
    );
    expect(rowLink).toHaveClass(
      'hover:bg-app-accent-muted',
      'focus-visible:bg-app-accent-muted',
    );
    expect(rowLink).not.toHaveClass(
      'hover:bg-app-fill-hover',
      'focus-visible:bg-app-fill-hover',
    );

    const arrow = rowLink.querySelector('svg.lucide-arrow-right');
    expect(arrow).toHaveClass(
      'duration-200',
      'group-hover:translate-x-1',
      'group-focus-visible:translate-x-1',
      'motion-reduce:transform-none',
      'motion-reduce:transition-none',
    );
  });

  it('delays comparison grids until the app shell can fit flexible tracks', () => {
    const { PortfolioAccountRegister } = jest.requireActual<{
      PortfolioAccountRegister: typeof PortfolioAccountRegisterModule.PortfolioAccountRegister;
    }>('./portfolio-account-register');
    const account = createAccount({});
    const registerProps = {
      accountGroups: [
        {
          accounts: [account],
          category: PORTFOLIO_ACCOUNT_CATEGORIES.investment,
          latestTotalValue: '12500.00',
          totalAccountCount: 1,
        },
      ],
      accountMetrics: new Map([['account-pea', createMetrics()]]),
      archivedAccountLinkedDataCounts: new Map<string, number>(),
    };
    const { rerender } = render(
      <PortfolioAccountRegister
        {...registerProps}
        showsArchivedAccounts={false}
      />,
    );

    const activeLink = screen.getByRole('link', {
      name: 'Ouvrir PEA Principal',
    });
    expect(activeLink).toHaveClass(
      'min-[75rem]:grid-cols-[minmax(0,1.55fr)_minmax(0,0.75fr)_minmax(0,0.8fr)_minmax(0,0.65fr)_2rem]',
    );
    expect(activeLink.className).not.toContain('lg:grid-cols-[');
    expect(activeLink.className).not.toContain('minmax(12rem');

    rerender(
      <PortfolioAccountRegister {...registerProps} showsArchivedAccounts />,
    );

    const archivedLink = screen.getByRole('link', {
      name: 'Ouvrir PEA Principal',
    });
    const actionGroup = screen.getByRole('group', {
      name: 'Actions pour PEA Principal',
    });
    const archivedHeader = screen.getByText('Actions').parentElement;

    expect(archivedLink).toHaveClass(
      'min-[90rem]:col-span-5',
      'min-[90rem]:grid-cols-subgrid',
    );
    expect(actionGroup).toHaveClass(
      'min-[90rem]:col-start-6',
      'min-[90rem]:border-t-0',
    );
    expect(archivedHeader).toHaveClass(
      'min-[90rem]:grid',
      'min-[90rem]:grid-cols-[minmax(0,1.55fr)_minmax(0,0.75fr)_minmax(0,0.8fr)_minmax(0,0.65fr)_2rem_minmax(0,1.5fr)]',
    );
    expect(archivedHeader?.className).not.toContain('minmax(16rem');
  });

  it('makes each active row one factual, accessible account link', () => {
    const { PortfolioAccountRegister } = jest.requireActual<{
      PortfolioAccountRegister: typeof PortfolioAccountRegisterModule.PortfolioAccountRegister;
    }>('./portfolio-account-register');
    const accounts = [
      createAccount({}),
      createAccount({
        id: 'account-negative',
        name: 'CTO en baisse',
        kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
      }),
      createAccount({
        id: 'account-zero',
        name: 'PEA stable',
      }),
      createAccount({
        id: 'account-empty',
        institution: null,
        name: 'PEA sans valorisation',
      }),
    ];
    const accountMetrics = new Map<string, PortfolioAccountCardMetrics>([
      ['account-pea', createMetrics()],
      [
        'account-negative',
        createMetrics({
          latestTotalValue: '8200.00',
          unrealizedGainLossAmount: '-250.00',
          unrealizedGainLossRate: -0.0296,
        }),
      ],
      [
        'account-zero',
        createMetrics({
          latestTotalValue: '3000.00',
          unrealizedGainLossAmount: '0.00',
          unrealizedGainLossRate: 0,
        }),
      ],
      [
        'account-empty',
        createMetrics({
          latestTotalValue: null,
          latestValuedAt: null,
          unrealizedGainLossAmount: null,
          unrealizedGainLossRate: null,
        }),
      ],
    ]);

    render(
      <PortfolioAccountRegister
        accountGroups={[
          {
            accounts,
            category: PORTFOLIO_ACCOUNT_CATEGORIES.investment,
            latestTotalValue: '23700.00',
            totalAccountCount: 4,
          },
        ]}
        accountMetrics={accountMetrics}
        archivedAccountLinkedDataCounts={new Map()}
        showsArchivedAccounts={false}
      />,
    );

    const rowLink = screen.getByRole('link', {
      name: 'Ouvrir PEA Principal',
    });
    expect(rowLink).toHaveAttribute('href', '/accounts/account-pea');
    expect(rowLink).toContainElement(screen.getByText('12 500,00 €'));
    expect(rowLink.querySelector('button')).toBeNull();
    expect(within(rowLink).getByText('Dernière valeur')).toHaveClass(
      'min-[75rem]:sr-only',
    );
    expect(
      within(rowLink).getByText('Dernière valeur').parentElement,
    ).toHaveClass('col-span-2', 'border-t', 'sm:col-span-1', 'sm:border-t-0');
    expect(within(rowLink).getByText('Valorisation').parentElement).toHaveClass(
      'col-span-2',
      'border-t',
      'sm:col-span-1',
      'sm:border-t-0',
    );
    expect(screen.getAllByRole('link')).toHaveLength(accounts.length);
    expect(screen.queryByText(/actualiser|à jour/i)).not.toBeInTheDocument();

    expect(screen.getAllByText('Valorisé au 2 mai 2026')).toHaveLength(3);
    expect(screen.getByText('Aucune valorisation')).toBeVisible();
    expect(screen.getByText('Établissement non renseigné')).toBeVisible();
    expect(screen.getByText('+400,00 €')).toHaveClass(
      'text-emerald-700',
      'dark:text-emerald-300',
    );
    expect(screen.getByText('-250,00 €')).toHaveClass(
      'text-red-700',
      'dark:text-red-300',
    );
    expect(screen.getByText('0,00 €')).toHaveClass('text-foreground');
    expect(screen.getByText('4 comptes')).toBeVisible();
    expect(screen.getByText('23 700,00 €', { selector: 'span' })).toBeVisible();

    const arrows = rowLink.querySelectorAll('svg.lucide-arrow-right');
    const mobileArrow = arrows.item(0);
    const desktopArrow = arrows.item(1);
    expect(arrows).toHaveLength(2);
    expect(mobileArrow.querySelectorAll('path').length).toBeGreaterThan(0);
    expect(desktopArrow.parentElement).toHaveClass('hidden', 'sm:flex');
    expect(mobileArrow).toHaveAttribute('aria-hidden', 'true');
    expect(desktopArrow).toHaveAttribute('aria-hidden', 'true');
    const mobileCta = within(rowLink).getByText('Voir le compte');
    expect(mobileCta.parentElement).toHaveClass('flex', 'sm:hidden');
    expect(mobileCta.closest('a')).toBe(rowLink);
    expect(within(rowLink).queryByRole('button')).not.toBeInTheDocument();
  });

  it('keeps archived detail, restore, and protected deletion as separate controls', () => {
    const { PortfolioAccountRegister } = jest.requireActual<{
      PortfolioAccountRegister: typeof PortfolioAccountRegisterModule.PortfolioAccountRegister;
    }>('./portfolio-account-register');
    const account = createAccount({
      id: 'account-archived',
      isArchived: true,
      kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
      name: 'CTO archivé',
    });

    render(
      <PortfolioAccountRegister
        accountGroups={[
          {
            accounts: [account],
            category: PORTFOLIO_ACCOUNT_CATEGORIES.investment,
            latestTotalValue: '12500.00',
            totalAccountCount: 1,
          },
        ]}
        accountMetrics={new Map([['account-archived', createMetrics()]])}
        archivedAccountLinkedDataCounts={new Map([['account-archived', 2]])}
        showsArchivedAccounts
      />,
    );

    const detailLink = screen.getByRole('link', {
      name: 'Ouvrir CTO archivé',
    });
    const restoreButton = screen.getByRole('button', {
      name: /restaurer/i,
    });
    const deleteButton = screen.getByRole('button', {
      name: /supprimer/i,
    });

    expect(detailLink).toBeVisible();
    expect(within(detailLink).getByText('Dernière valeur')).toHaveClass(
      'min-[90rem]:sr-only',
    );
    expect(within(detailLink).getByText('Dernière valeur')).not.toHaveClass(
      'min-[75rem]:sr-only',
    );
    expect(restoreButton).toBeVisible();
    expect(deleteButton).toBeVisible();
    expect(detailLink).not.toContainElement(restoreButton);
    expect(detailLink).not.toContainElement(deleteButton);
    expect(deleteButton).toBeDisabled();
    expect(screen.getByText('Suppression impossible')).toBeVisible();
  });
});
