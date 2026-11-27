/** @fileoverview Adapts fictional demo fixtures to the real accounts register. */

import type {
  PortfolioAccountCardMetrics,
  PortfolioAccountGroup,
} from '@/app/accounts/_services/accounts-list-server-data';
import { filterPortfolioAccounts } from '@/app/accounts/_services/accounts-list-query';
import {
  PORTFOLIO_ACCOUNT_CATEGORIES,
  PORTFOLIO_ACCOUNT_KINDS,
} from '@/lib/constants/portfolio';
import { getPortfolioAccountCategory } from '@/lib/portfolio/portfolio-account-behavior';
import type { PortfolioAccountSummary } from '@/lib/types/portfolio';

import { demoAccounts } from './demo-accounts';

const demoAccountKinds = {
  'demo-life-insurance': PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
  'demo-pea': PORTFOLIO_ACCOUNT_KINDS.pea,
  'demo-cto': PORTFOLIO_ACCOUNT_KINDS.brokerage,
  'demo-bank-savings': PORTFOLIO_ACCOUNT_KINDS.livretA,
  'demo-per': PORTFOLIO_ACCOUNT_KINDS.per,
  'demo-crypto': PORTFOLIO_ACCOUNT_KINDS.crypto,
} as const;

const valuedAt = new Date('2026-07-12T00:00:00.000Z');
const openedAt = new Date('2024-01-04T00:00:00.000Z');

const portfolioAccounts: PortfolioAccountSummary[] = demoAccounts.map(
  (account) => ({
    createdAt: openedAt,
    currency: 'EUR',
    id: account.id,
    institution: account.name.split(' ').slice(1).join(' ') || null,
    isArchived: false,
    kind: demoAccountKinds[account.id as keyof typeof demoAccountKinds],
    name: account.name,
    openedAt,
    perContributionDeductibility: null,
    taxExitMode: null,
    updatedAt: valuedAt,
  }),
);

/** Finds a portfolio-shaped record from the fictional dataset only. */
export function getDemoPortfolioAccount(
  id: string,
): PortfolioAccountSummary | undefined {
  return portfolioAccounts.find((account) => account.id === id);
}

/** Produces the same grouped register contract as the protected page. */
export function getDemoRegisterData(search = ''): {
  accountGroups: PortfolioAccountGroup[];
  accountMetrics: Map<string, PortfolioAccountCardMetrics>;
} {
  const visibleAccounts = filterPortfolioAccounts(portfolioAccounts, search);
  const accountMetrics = new Map<string, PortfolioAccountCardMetrics>(
    demoAccounts.map((account) => [
      account.id,
      {
        latestTotalValue: account.value.toFixed(2),
        latestValuedAt: valuedAt,
        unrealizedGainLossAmount: (account.value - account.invested).toFixed(2),
        unrealizedGainLossRate:
          (account.value - account.invested) / account.invested,
      },
    ]),
  );
  const categoryOrder = [
    PORTFOLIO_ACCOUNT_CATEGORIES.investment,
    PORTFOLIO_ACCOUNT_CATEGORIES.bankSavings,
    PORTFOLIO_ACCOUNT_CATEGORIES.crypto,
  ];
  const accountGroups = categoryOrder.flatMap((category) => {
    const accounts = visibleAccounts.filter(
      (account) => getPortfolioAccountCategory(account.kind) === category,
    );
    if (accounts.length === 0) return [];
    return [
      {
        accounts,
        category,
        latestTotalValue: accounts
          .reduce(
            (sum, account) =>
              sum +
              Number(accountMetrics.get(account.id)?.latestTotalValue ?? 0),
            0,
          )
          .toFixed(2),
        totalAccountCount: accounts.length,
      },
    ];
  });

  return { accountGroups, accountMetrics };
}
