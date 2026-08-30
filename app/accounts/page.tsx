import type { Metadata } from 'next';
import { Archive, Building2, CalendarDays, CircleCheck } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { AppPage } from '@/components/app/app-page';
import { AppShell } from '@/components/app/app-shell';
import { ActionArrowLink } from '@/components/ui/action';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
} from '@/components/ui/pagination';
import { TabsLink, TabsNavigationList } from '@/components/ui/tabs';
import { getAuthenticatedAppUser } from '@/lib/auth/app-shell-runtime';
import { getCurrentProfile } from '@/lib/auth/profile-runtime';
import { canCreatePortfolioAccount } from '@/lib/billing/billing-entitlements';
import { getProfileBillingUsage } from '@/lib/billing/billing-usage';
import {
  PORTFOLIO_ACCOUNT_CATEGORY_DESCRIPTIONS,
  PORTFOLIO_ACCOUNT_CATEGORY_LABELS,
  PORTFOLIO_ACCOUNT_KIND_LABELS,
} from '@/lib/constants/portfolio';
import { APP_ROUTES, getAccountRoute } from '@/lib/constants/routes';
import {
  formatMoneyCurrency,
  formatSignedMoneyCurrency,
} from '@/lib/formatters/money';
import type { PortfolioAccountSummary } from '@/lib/types/portfolio';

import { AddPortfolioAccountDialog } from './add-portfolio-account-dialog';
import {
  loadAccountsListServerData,
  type PortfolioAccountCardMetrics,
} from './_services/accounts-list-server-data';
import { getAccountsListHref } from './_services/accounts-list-query';
import { DeletePortfolioAccountButton } from './delete-portfolio-account-button';
import { PortfolioAccountKindIcon } from './portfolio-account-kind-icon';
import { RestorePortfolioAccountButton } from './restore-portfolio-account-button';

const ARCHIVED_ACCOUNT_LIST_STATUS = 'archived';
const ACCOUNT_DATE_FORMATTER = new Intl.DateTimeFormat('fr-FR', {
  dateStyle: 'medium',
});

type AccountsPageProps = {
  searchParams: Promise<{
    page?: string | string[];
    search?: string | string[];
    status?: string | string[];
  }>;
};

export const metadata: Metadata = {
  title: 'Comptes',
  robots: {
    index: false,
    follow: false,
  },
};

/**
 * Lists active or archived investment accounts for the current profile.
 */
export default async function AccountsPage({
  searchParams,
}: AccountsPageProps) {
  const [{ page, search, status }, user, currentProfile] = await Promise.all([
    searchParams,
    getAuthenticatedAppUser(),
    getCurrentProfile(),
  ]);

  if (!currentProfile) {
    redirect(APP_ROUTES.home);
  }

  const [accountsListData, billingUsage] = await Promise.all([
    loadAccountsListServerData({
      page,
      profileId: currentProfile.profile.id,
      search,
      status,
    }),
    getProfileBillingUsage(currentProfile.profile.id),
  ]);
  const portfolioAccountLimitReached = !canCreatePortfolioAccount(
    billingUsage.entitlements,
    billingUsage.usage.portfolioAccountCount,
  );

  return (
    <AppShell user={user}>
      <AppPage>
        <header className="flex flex-col gap-6 border-b border-border pb-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-3xl space-y-4">
            <div className="space-y-2">
              <CardLabel size="md">Patrimoine</CardLabel>
              <h1 className="text-balance text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                Comptes patrimoniaux
              </h1>
            </div>
            <p className="max-w-2xl text-sm leading-7 text-muted-foreground sm:text-base">
              Créez vos comptes patrimoniaux pour organiser vos enveloppes
              d’investissement, votre épargne salariale, vos livrets bancaires
              et votre poche crypto avant d’y ajouter vos positions et
              opérations.
            </p>
          </div>

          <div className="flex items-center">
            <AddPortfolioAccountDialog
              currentPlan={billingUsage.entitlements.accessPlan}
              portfolioAccountLimitReached={portfolioAccountLimitReached}
            />
          </div>
        </header>

        <section className="space-y-4">
          <TabsNavigationList variant="accent" aria-label="Statut des comptes">
            <TabsLink
              href={getAccountsListHref({
                search: accountsListData.searchQuery,
              })}
              active={!accountsListData.showsArchivedAccounts}
            >
              <CircleCheck aria-hidden="true" />
              Actifs
              <span className="rounded-full bg-app-fill-strong px-1.5 py-0.5 text-[0.68rem] leading-none text-zinc-300">
                {accountsListData.activeAccountsCount}
              </span>
            </TabsLink>
            <TabsLink
              href={getAccountsListHref({
                search: accountsListData.searchQuery,
                status: ARCHIVED_ACCOUNT_LIST_STATUS,
              })}
              active={accountsListData.showsArchivedAccounts}
            >
              <Archive aria-hidden="true" />
              Archivés
              <span className="rounded-full bg-app-fill-strong px-1.5 py-0.5 text-[0.68rem] leading-none text-zinc-300">
                {accountsListData.archivedAccountsCount}
              </span>
            </TabsLink>
          </TabsNavigationList>

          {accountsListData.accounts.length > 0 ? (
            <div className="space-y-8">
              {accountsListData.accountGroups.map((group) => (
                <section key={group.category} className="space-y-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <h2 className="text-base font-semibold text-white">
                        {PORTFOLIO_ACCOUNT_CATEGORY_LABELS[group.category]}
                      </h2>
                      <span className="rounded-full bg-app-fill-strong px-2 py-0.5 text-xs text-zinc-300">
                        {group.accounts.length}
                      </span>
                    </div>
                    <p className="text-sm leading-6 text-muted-foreground">
                      {PORTFOLIO_ACCOUNT_CATEGORY_DESCRIPTIONS[group.category]}
                    </p>
                  </div>

                  <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {group.accounts.map((account) => (
                      <PortfolioAccountCard
                        key={account.id}
                        account={account}
                        metrics={
                          accountsListData.accountMetrics.get(account.id) ??
                          null
                        }
                        linkedDataCount={
                          accountsListData.archivedAccountLinkedDataCounts.get(
                            account.id,
                          ) ?? 0
                        }
                        showsArchivedAccounts={
                          accountsListData.showsArchivedAccounts
                        }
                      />
                    ))}
                  </div>
                </section>
              ))}
              <AccountsPagination
                currentPage={accountsListData.pagination.currentPage}
                pageCount={accountsListData.pagination.pageCount}
                searchQuery={accountsListData.searchQuery}
                showsArchivedAccounts={accountsListData.showsArchivedAccounts}
              />
            </div>
          ) : (
            <Card className="px-6 py-8">
              <div className="mx-auto max-w-2xl text-center">
                <CardLabel size="md">Démarrage</CardLabel>
                <CardTitle size="xl" className="mt-3">
                  {accountsListData.emptyState.title}
                </CardTitle>
                <CardDescription size="lg" className="mt-3">
                  {accountsListData.emptyState.description}
                </CardDescription>
                {!accountsListData.showsArchivedAccounts ? (
                  <div className="mt-6 flex justify-center">
                    <AddPortfolioAccountDialog
                      currentPlan={billingUsage.entitlements.accessPlan}
                      portfolioAccountLimitReached={
                        portfolioAccountLimitReached
                      }
                    />
                  </div>
                ) : null}
              </div>
            </Card>
          )}
        </section>
      </AppPage>
    </AppShell>
  );
}

function AccountsPagination({
  currentPage,
  pageCount,
  searchQuery,
  showsArchivedAccounts,
}: {
  currentPage: number;
  pageCount: number;
  searchQuery: string;
  showsArchivedAccounts: boolean;
}) {
  const pages = getAccountsPaginationPages(currentPage, pageCount);
  let ellipsisCount = 0;

  if (pageCount <= 1) {
    return null;
  }

  return (
    <Pagination className="pt-2">
      <PaginationContent>
        <PaginationItem>
          <AccountsPaginationLink
            ariaLabel="Page précédente"
            disabled={currentPage <= 1}
            href={getAccountsListHref({
              page: currentPage - 1,
              search: searchQuery,
              status: showsArchivedAccounts
                ? ARCHIVED_ACCOUNT_LIST_STATUS
                : undefined,
            })}
            text="Précédent"
          />
        </PaginationItem>
        {pages.map((paginationPage) =>
          paginationPage === 'ellipsis' ? (
            <PaginationItem key={`ellipsis-${++ellipsisCount}`}>
              <PaginationEllipsis />
            </PaginationItem>
          ) : (
            <PaginationItem key={paginationPage}>
              <AccountsPaginationLink
                ariaLabel={`Page ${paginationPage}`}
                current={paginationPage === currentPage}
                href={getAccountsListHref({
                  page: paginationPage,
                  search: searchQuery,
                  status: showsArchivedAccounts
                    ? ARCHIVED_ACCOUNT_LIST_STATUS
                    : undefined,
                })}
                text={String(paginationPage)}
              />
            </PaginationItem>
          ),
        )}
        <PaginationItem>
          <AccountsPaginationLink
            ariaLabel="Page suivante"
            disabled={currentPage >= pageCount}
            href={getAccountsListHref({
              page: currentPage + 1,
              search: searchQuery,
              status: showsArchivedAccounts
                ? ARCHIVED_ACCOUNT_LIST_STATUS
                : undefined,
            })}
            text="Suivant"
          />
        </PaginationItem>
      </PaginationContent>
    </Pagination>
  );
}

function AccountsPaginationLink({
  ariaLabel,
  current = false,
  disabled = false,
  href,
  text,
}: {
  ariaLabel?: string;
  current?: boolean;
  disabled?: boolean;
  href: string;
  text: string;
}) {
  const className =
    'inline-flex h-8 min-w-8 items-center justify-center rounded-lg border border-transparent px-2.5 text-sm font-medium text-zinc-200 transition-colors hover:bg-card/85 hover:text-white aria-[current=page]:border-white/10 aria-[current=page]:bg-app-surface-raised aria-[current=page]:text-white aria-disabled:pointer-events-none aria-disabled:opacity-50';

  if (disabled) {
    return (
      <span aria-disabled="true" aria-label={ariaLabel} className={className}>
        {text}
      </span>
    );
  }

  return (
    <Link
      aria-current={current ? 'page' : undefined}
      aria-label={ariaLabel}
      className={className}
      href={href}
    >
      {text}
    </Link>
  );
}

function PortfolioAccountCard({
  account,
  linkedDataCount,
  metrics,
  showsArchivedAccounts,
}: {
  account: PortfolioAccountSummary;
  linkedDataCount: number;
  metrics: PortfolioAccountCardMetrics | null;
  showsArchivedAccounts: boolean;
}) {
  return (
    <Card className="px-6 py-6 transition-colors duration-200 ease-out hover:border-app-border-hover">
      <div className="space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-2">
            <CardLabel>{PORTFOLIO_ACCOUNT_KIND_LABELS[account.kind]}</CardLabel>
            <CardTitle size="lg">{account.name}</CardTitle>
          </div>
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-app-fill-strong text-zinc-100">
            <PortfolioAccountKindIcon
              kind={account.kind}
              aria-hidden="true"
              className="h-4.5 w-4.5"
            />
          </span>
        </div>

        <div className="space-y-3">
          <div className="flex items-center gap-3 text-sm text-muted-foreground">
            <Building2 aria-hidden="true" className="h-4 w-4" />
            <span>{account.institution ?? 'Établissement non renseigné'}</span>
          </div>
          <div className="flex items-center gap-3 text-sm text-muted-foreground">
            <CalendarDays aria-hidden="true" className="h-4 w-4" />
            <span>Ouvert le {formatAccountDate(account.openedAt)}</span>
          </div>
        </div>

        <AccountCardMetricGrid account={account} metrics={metrics} />

        <ActionArrowLink href={getAccountRoute(account.id)}>
          Voir le compte
        </ActionArrowLink>
        {showsArchivedAccounts ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <RestorePortfolioAccountButton
              accountId={account.id}
              size="default"
            />
            <DeletePortfolioAccountButton
              accountId={account.id}
              accountName={account.name}
              hasLinkedData={linkedDataCount > 0}
              size="default"
            />
          </div>
        ) : null}
      </div>
    </Card>
  );
}

function AccountCardMetricGrid({
  account,
  metrics,
}: {
  account: PortfolioAccountSummary;
  metrics: PortfolioAccountCardMetrics | null;
}) {
  return (
    <dl className="grid gap-3 rounded-lg border border-app-accent/35 bg-app-accent-muted/25 p-3 sm:grid-cols-2">
      <AccountCardMetric
        label="Total valorisé"
        value={
          metrics?.latestTotalValue
            ? formatMoneyCurrency(metrics.latestTotalValue, account.currency)
            : '—'
        }
        detail={
          metrics?.latestValuedAt
            ? `Au ${formatAccountDate(metrics.latestValuedAt)}`
            : 'Aucune valorisation'
        }
      />
      <AccountCardMetric
        label="Plus-value latente"
        tone={getUnrealizedGainLossTone(metrics)}
        value={
          metrics?.unrealizedGainLossAmount
            ? formatSignedMoneyCurrency(
                Number(metrics.unrealizedGainLossAmount),
                account.currency,
              )
            : '—'
        }
        detail={formatUnrealizedGainLossRate(metrics)}
      />
    </dl>
  );
}

function AccountCardMetric({
  detail,
  label,
  tone = 'neutral',
  value,
}: {
  detail: string;
  label: string;
  tone?: 'negative' | 'neutral' | 'positive';
  value: string;
}) {
  return (
    <div className="min-w-0 space-y-1">
      <dt className="text-xs font-medium text-app-accent-soft">{label}</dt>
      <dd
        className={`truncate font-mono text-sm font-semibold tabular-nums ${getAccountCardMetricValueClassName(tone)}`}
      >
        {value}
      </dd>
      <dd className="text-xs text-muted-foreground">{detail}</dd>
    </div>
  );
}

function getAccountCardMetricValueClassName(
  tone: 'negative' | 'neutral' | 'positive',
) {
  if (tone === 'positive') {
    return 'text-emerald-300';
  }

  if (tone === 'negative') {
    return 'text-rose-300';
  }

  return 'text-white';
}

function getUnrealizedGainLossTone(
  metrics: PortfolioAccountCardMetrics | null,
) {
  const amount = Number(metrics?.unrealizedGainLossAmount ?? 0);

  if (amount > 0) {
    return 'positive';
  }

  if (amount < 0) {
    return 'negative';
  }

  return 'neutral';
}

function formatUnrealizedGainLossRate(
  metrics: PortfolioAccountCardMetrics | null,
) {
  if (!metrics?.unrealizedGainLossAmount) {
    return 'Non calculable';
  }

  if (metrics.unrealizedGainLossRate === null) {
    return 'Taux indisponible';
  }

  return new Intl.NumberFormat('fr-FR', {
    maximumFractionDigits: 1,
    minimumFractionDigits: 1,
    signDisplay: 'always',
    style: 'percent',
  }).format(metrics.unrealizedGainLossRate);
}

function formatAccountDate(date: Date) {
  return ACCOUNT_DATE_FORMATTER.format(date);
}

function getAccountsPaginationPages(
  currentPage: number,
  pageCount: number,
): Array<number | 'ellipsis'> {
  if (pageCount <= 5) {
    return Array.from({ length: pageCount }, (_, index) => index + 1);
  }

  if (currentPage <= 3) {
    return [1, 2, 3, 'ellipsis', pageCount];
  }

  if (currentPage >= pageCount - 2) {
    return [1, 'ellipsis', pageCount - 2, pageCount - 1, pageCount];
  }

  return [1, 'ellipsis', currentPage, 'ellipsis', pageCount];
}
