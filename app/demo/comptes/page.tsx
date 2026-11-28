import type { Metadata } from 'next';

import { AccountsListInteractiveRegion } from '@/app/accounts/_components/accounts-list-interactive-region';
import { PortfolioAccountRegister } from '@/app/accounts/_components/portfolio-account-register';
import { DashboardKpiSectionView } from '@/app/dashboard/_components/dashboard-kpi-section';
import { AppPage } from '@/components/app/app-page';
import { APP_ROUTES, getDemoAccountRoute } from '@/lib/constants/routes';

import { demoAccounts } from '../demo-accounts';
import { demoDashboardKpiData } from '../demo-dashboard-data';
import { getDemoRegisterData } from '../demo-register-data';
import { DemoShell } from '../demo-shell';

export const metadata: Metadata = {
  title: 'Comptes de démonstration',
  robots: { index: false, follow: false },
};

/** Shows fictional accounts using the protected app's register and layout. */
export default async function DemoAccountsPage({
  searchParams,
}: {
  searchParams?: Promise<{ search?: string | string[] }>;
} = {}) {
  const params = await searchParams;
  const search = Array.isArray(params?.search)
    ? params.search[0]
    : params?.search;
  const { accountGroups, accountMetrics } = getDemoRegisterData(search);

  return (
    <DemoShell>
      <AppPage>
        <header className="flex flex-col gap-6 border-b border-border pb-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-3xl space-y-3">
            <h1 className="text-balance text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
              Vos comptes
            </h1>
            <p className="max-w-[70ch] text-sm leading-7 text-muted-foreground sm:text-base">
              Retrouvez vos enveloppes, leur dernière valeur connue et leur
              performance lorsqu’elle peut être calculée à partir des données.
            </p>
          </div>
          <span className="text-xs text-muted-foreground">
            Démo · Données fictives · Lecture seule
          </span>
        </header>

        <DashboardKpiSectionView
          data={demoDashboardKpiData}
          showDetails={false}
          showSupportingStatus
        />

        <section aria-label="Registre des comptes" className="space-y-6">
          <AccountsListInteractiveRegion
            activeCount={demoAccounts.length}
            archivedCount={0}
            basePath={APP_ROUTES.demoAccounts}
            searchQuery={search ?? ''}
            showArchivedToggle={false}
            showsArchivedAccounts={false}
          >
            {accountGroups.length > 0 ? (
              <PortfolioAccountRegister
                accountGroups={accountGroups}
                accountMetrics={accountMetrics}
                archivedAccountLinkedDataCounts={new Map()}
                getAccountHref={getDemoAccountRoute}
                showsArchivedAccounts={false}
              />
            ) : (
              <p className="rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground">
                Aucun compte fictif ne correspond à cette recherche.
              </p>
            )}
          </AccountsListInteractiveRegion>
        </section>
      </AppPage>
    </DemoShell>
  );
}
