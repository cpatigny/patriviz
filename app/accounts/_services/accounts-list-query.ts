import {
  PORTFOLIO_ACCOUNT_CATEGORY_LABELS,
  PORTFOLIO_ACCOUNT_KIND_LABELS,
} from '@/lib/constants/portfolio';
import { getPortfolioAccountCategory } from '@/lib/portfolio/portfolio-account-behavior';
import type { PortfolioAccountSummary } from '@/lib/types/portfolio';

export const ACCOUNTS_LIST_SEARCH_QUERY_PARAM = 'search';

export function normalizeAccountsSearchQuery(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLocaleLowerCase('fr-FR');
}

export function filterPortfolioAccounts(
  accounts: readonly PortfolioAccountSummary[],
  rawSearch: string,
) {
  const search = normalizeAccountsSearchQuery(rawSearch);
  if (!search) return [...accounts];

  return accounts.filter((account) => {
    const category = getPortfolioAccountCategory(account.kind);
    return [
      account.name,
      account.institution ?? '',
      PORTFOLIO_ACCOUNT_KIND_LABELS[account.kind],
      PORTFOLIO_ACCOUNT_CATEGORY_LABELS[category],
    ].some((candidate) =>
      normalizeAccountsSearchQuery(candidate).includes(search),
    );
  });
}

export function getAccountsListHref({
  basePath = '/accounts',
  page,
  search,
  status,
}: {
  basePath?: string;
  page?: number | undefined;
  search?: string | undefined;
  status?: string | undefined;
}) {
  const params = new URLSearchParams();

  if (status) {
    params.set('status', status);
  }

  if (search?.trim()) {
    params.set(ACCOUNTS_LIST_SEARCH_QUERY_PARAM, search);
  }

  if (page && page > 1) {
    params.set('page', String(page));
  }

  const query = params.toString();
  return query ? `${basePath}?${query}` : basePath;
}
