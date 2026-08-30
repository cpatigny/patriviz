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
      'lg:sr-only',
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

    const arrow = rowLink.querySelector('svg.lucide-arrow-right');
    expect(arrow).toBeInTheDocument();
    expect(arrow?.querySelectorAll('path').length).toBeGreaterThan(0);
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
      'xl:sr-only',
    );
    expect(within(detailLink).getByText('Dernière valeur')).not.toHaveClass(
      'lg:sr-only',
    );
    expect(restoreButton).toBeVisible();
    expect(deleteButton).toBeVisible();
    expect(detailLink).not.toContainElement(restoreButton);
    expect(detailLink).not.toContainElement(deleteButton);
    expect(deleteButton).toBeDisabled();
    expect(screen.getByText('Suppression impossible')).toBeVisible();
  });
});
