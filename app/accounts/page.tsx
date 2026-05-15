import { Archive, Building2, CalendarDays, CircleCheck } from 'lucide-react';
import { redirect } from 'next/navigation';

import { AppPage } from '@/components/app/app-page';
import { AppShell } from '@/components/app/app-shell';
import { ActionArrowLink } from '@/components/ui/action';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { TabsLink, TabsNavigationList } from '@/components/ui/tabs';
import { getAuthenticatedAppUser } from '@/lib/auth/app-shell-runtime';
import { getCurrentProfile } from '@/lib/auth/profile-runtime';
import {
  PORTFOLIO_ACCOUNT_CATEGORIES,
  PORTFOLIO_ACCOUNT_CATEGORY_DESCRIPTIONS,
  PORTFOLIO_ACCOUNT_CATEGORY_LABELS,
  PORTFOLIO_ACCOUNT_KIND_LABELS,
} from '@/lib/constants/portfolio';
import { APP_ROUTES, getAccountRoute } from '@/lib/constants/routes';
import { getPortfolioAccountCategory } from '@/lib/portfolio/portfolio-account-behavior';
import {
  countPrismaPortfolioAccountsDeletionBlockingData,
  listPrismaActivePortfolioAccountsByProfileId,
  listPrismaArchivedPortfolioAccountsByProfileId,
} from '@/lib/portfolio/portfolio-account-repository';
import type { PortfolioAccountSummary } from '@/lib/types/portfolio';

import { AddPortfolioAccountDialog } from './add-portfolio-account-dialog';
import { DeletePortfolioAccountButton } from './delete-portfolio-account-button';
import { PortfolioAccountKindIcon } from './portfolio-account-kind-icon';
import { RestorePortfolioAccountButton } from './restore-portfolio-account-button';

const ACCOUNT_LIST_STATUS_QUERY_PARAM = 'status';
const ARCHIVED_ACCOUNT_LIST_STATUS = 'archived';
const ACCOUNT_CATEGORY_ORDER = [
  PORTFOLIO_ACCOUNT_CATEGORIES.investment,
  PORTFOLIO_ACCOUNT_CATEGORIES.employeeSavings,
  PORTFOLIO_ACCOUNT_CATEGORIES.bankSavings,
  PORTFOLIO_ACCOUNT_CATEGORIES.crypto,
] as const;
const ACCOUNT_DATE_FORMATTER = new Intl.DateTimeFormat('fr-FR', {
  dateStyle: 'medium',
});

type AccountsPageProps = {
  searchParams: Promise<{
    status?: string | string[];
  }>;
};

/**
 * Lists active or archived investment accounts for the current profile.
 */
export default async function AccountsPage({
  searchParams,
}: AccountsPageProps) {
  const [{ status }, user, currentProfile] = await Promise.all([
    searchParams,
    getAuthenticatedAppUser(),
    getCurrentProfile(),
  ]);

  if (!currentProfile) {
    redirect(APP_ROUTES.home);
  }

  const showsArchivedAccounts =
    getSingleSearchParamValue(status) === ARCHIVED_ACCOUNT_LIST_STATUS;
  const [activeAccounts, archivedAccounts] = await Promise.all([
    listPrismaActivePortfolioAccountsByProfileId(currentProfile.profile.id),
    listPrismaArchivedPortfolioAccountsByProfileId(currentProfile.profile.id),
  ]);
  const archivedAccountLinkedDataCounts = showsArchivedAccounts
    ? await countPrismaPortfolioAccountsDeletionBlockingData(archivedAccounts)
    : new Map<string, number>();
  const accounts = showsArchivedAccounts ? archivedAccounts : activeAccounts;
  const accountGroups = groupPortfolioAccountsByCategory(accounts);
  const emptyState = getAccountsEmptyState(showsArchivedAccounts);

  return (
    <AppShell user={user}>
      <AppPage>
        <header className="flex flex-col gap-6 border-b border-border pb-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-3xl space-y-4">
            <div className="space-y-2">
              <CardLabel size="md">Patrimoine</CardLabel>
              <h1 className="text-balance text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                Comptes d’investissement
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
            <AddPortfolioAccountDialog />
          </div>
        </header>

        <section className="space-y-4">
          <TabsNavigationList variant="accent" aria-label="Statut des comptes">
            <TabsLink
              href={APP_ROUTES.accounts}
              active={!showsArchivedAccounts}
            >
              <CircleCheck aria-hidden="true" />
              Actifs
              <span className="rounded-full bg-app-fill-strong px-1.5 py-0.5 text-[0.68rem] leading-none text-zinc-300">
                {activeAccounts.length}
              </span>
            </TabsLink>
            <TabsLink
              href={`${APP_ROUTES.accounts}?${ACCOUNT_LIST_STATUS_QUERY_PARAM}=${ARCHIVED_ACCOUNT_LIST_STATUS}`}
              active={showsArchivedAccounts}
            >
              <Archive aria-hidden="true" />
              Archivés
              <span className="rounded-full bg-app-fill-strong px-1.5 py-0.5 text-[0.68rem] leading-none text-zinc-300">
                {archivedAccounts.length}
              </span>
            </TabsLink>
          </TabsNavigationList>

          {accounts.length > 0 ? (
            <div className="space-y-8">
              {accountGroups.map((group) => (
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
                        linkedDataCount={
                          archivedAccountLinkedDataCounts.get(account.id) ?? 0
                        }
                        showsArchivedAccounts={showsArchivedAccounts}
                      />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          ) : (
            <Card className="px-6 py-8">
              <div className="mx-auto max-w-2xl text-center">
                <CardLabel size="md">Démarrage</CardLabel>
                <CardTitle size="xl" className="mt-3">
                  {emptyState.title}
                </CardTitle>
                <CardDescription size="lg" className="mt-3">
                  {emptyState.description}
                </CardDescription>
                {!showsArchivedAccounts ? (
                  <div className="mt-6 flex justify-center">
                    <AddPortfolioAccountDialog />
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

function getSingleSearchParamValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function getAccountsEmptyState(showsArchivedAccounts: boolean) {
  if (showsArchivedAccounts) {
    return {
      title: 'Aucun compte archivé',
      description:
        'Les comptes archivés apparaîtront ici pour consultation ou restauration.',
    };
  }

  return {
    title: 'Aucun compte créé pour le moment',
    description:
      'Créez votre premier compte pour commencer à organiser vos placements, votre épargne bancaire et votre poche crypto.',
  };
}

function groupPortfolioAccountsByCategory(accounts: PortfolioAccountSummary[]) {
  return ACCOUNT_CATEGORY_ORDER.map((category) => ({
    accounts: accounts.filter(
      (account) => getPortfolioAccountCategory(account.kind) === category,
    ),
    category,
  })).filter((group) => group.accounts.length > 0);
}

function PortfolioAccountCard({
  account,
  linkedDataCount,
  showsArchivedAccounts,
}: {
  account: PortfolioAccountSummary;
  linkedDataCount: number;
  showsArchivedAccounts: boolean;
}) {
  return (
    <Card className="px-6 py-6">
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

function formatAccountDate(date: Date) {
  return ACCOUNT_DATE_FORMATTER.format(date);
}
