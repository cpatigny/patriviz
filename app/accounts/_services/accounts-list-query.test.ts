import { describe, expect, it } from '@jest/globals';

import type { PortfolioAccountSummary } from '@/lib/types/portfolio';

import {
  filterPortfolioAccounts,
  getAccountsListHref,
  normalizeAccountsSearchQuery,
} from './accounts-list-query';

describe('accounts list query', () => {
  it('normalizes accents, whitespace and case', () => {
    expect(normalizeAccountsSearchQuery('  Épargne   Salariale ')).toBe(
      'epargne salariale',
    );
  });

  it('matches account name, institution, kind and category labels', () => {
    const accounts = [
      createAccount({
        name: 'PEA Principal',
        institution: 'BoursoBank',
        kind: 'PEA',
      }),
      createAccount({
        name: 'Plan entreprise',
        institution: 'Amundi',
        kind: 'PEE',
      }),
    ];

    expect(filterPortfolioAccounts(accounts, 'bourso')).toHaveLength(1);
    expect(filterPortfolioAccounts(accounts, 'pea')).toHaveLength(1);
    expect(filterPortfolioAccounts(accounts, 'epargne salariale')).toHaveLength(
      1,
    );
  });

  it('preserves status and search while changing page', () => {
    expect(
      getAccountsListHref({ page: 2, search: 'Linxea', status: 'archived' }),
    ).toBe('/accounts?status=archived&search=Linxea&page=2');
  });

  it('omits a blank search query from the canonical URL', () => {
    expect(getAccountsListHref({ search: '   ' })).toBe('/accounts');
  });

  it('omits the first page from the canonical URL', () => {
    expect(getAccountsListHref({ page: 1 })).toBe('/accounts');
  });
});

function createAccount(
  overrides: Partial<PortfolioAccountSummary>,
): PortfolioAccountSummary {
  return {
    createdAt: new Date('2026-05-01T00:00:00.000Z'),
    currency: 'EUR',
    id: 'account-1',
    institution: 'Boursobank',
    isArchived: false,
    kind: 'PEA',
    name: 'Compte principal',
    openedAt: new Date('2021-04-12T00:00:00.000Z'),
    perContributionDeductibility: null,
    taxExitMode: null,
    updatedAt: new Date('2026-05-01T00:00:00.000Z'),
    ...overrides,
  };
}
