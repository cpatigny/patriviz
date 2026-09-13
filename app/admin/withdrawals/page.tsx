/** @fileoverview Admin-only, paginated and read-only global withdrawal tracking. */
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AppPage } from '@/components/app/app-page';
import { AppShell } from '@/components/app/app-shell';
import { AdminWithdrawalsList } from '@/components/admin/admin-withdrawals-list';
import { ActionLink, BackLink } from '@/components/ui/action';
import { requireAuthenticatedAdminAppUser } from '@/lib/auth/app-shell-runtime';
import { listAdminWithdrawals } from '@/lib/billing/admin-withdrawal-repository';
import {
  getAdminWithdrawalsHref,
  parseAdminWithdrawalSearchParams,
} from '@/lib/billing/admin-withdrawal-presentation';
import { APP_ROUTES } from '@/lib/constants/routes';
import { WithdrawalFiltersForm } from './withdrawal-filters-form';
import { WithdrawalRefreshButton } from './withdrawal-refresh-button';

export const metadata: Metadata = {
  title: 'Rétractations',
  robots: { index: false, follow: false },
};

/** Authenticates before resolving any declaration data, including filtered user histories. */
export default async function AdminWithdrawalsPage({
  searchParams = Promise.resolve({}),
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireAuthenticatedAdminAppUser();
  const filters = parseAdminWithdrawalSearchParams(await searchParams);
  if (!filters) notFound();
  const result = await listAdminWithdrawals(filters);
  const { after, ...firstPageFilters } = filters;
  return (
    <AppShell user={user}>
      <AppPage className="gap-6 lg:gap-7">
        <header className="space-y-5">
          <BackLink href={APP_ROUTES.admin} className="self-start">
            Retour à l’administration
          </BackLink>
          <div className="space-y-2">
            <h1 className="text-3xl font-semibold tracking-tight text-foreground">
              Rétractations
            </h1>
            <p className="text-sm leading-6 text-muted-foreground">
              Demandes, remboursements et accusés de réception.
            </p>
          </div>
        </header>
        {filters.userId ? (
          <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
            <p>Historique limité à l’utilisateur sélectionné.</p>
            <ActionLink
              href={APP_ROUTES.adminWithdrawals}
              variant="subtle"
              size="compact"
            >
              Voir tous les utilisateurs
            </ActionLink>
          </div>
        ) : null}
        <WithdrawalFiltersForm
          key={getAdminWithdrawalsHref(firstPageFilters)}
          filters={firstPageFilters}
        />
        <section
          className="space-y-4"
          aria-labelledby="withdrawal-history-title"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h2
                id="withdrawal-history-title"
                className="text-base font-semibold text-foreground"
              >
                Historique
              </h2>
              <p className="text-sm text-muted-foreground">
                {result.items.length} demande
                {result.items.length > 1 ? 's' : ''} affichée
                {result.items.length > 1 ? 's' : ''} · Plus récentes en premier
              </p>
            </div>
            <WithdrawalRefreshButton />
          </div>
          <AdminWithdrawalsList items={result.items} />
          {after || result.nextCursor ? (
            <nav
              aria-label="Pagination des rétractations"
              className="flex flex-wrap gap-3"
            >
              {after ? (
                <ActionLink
                  href={getAdminWithdrawalsHref(firstPageFilters)}
                  variant="subtle"
                >
                  Revenir aux plus récentes
                </ActionLink>
              ) : null}
              {result.nextCursor ? (
                <ActionLink
                  href={getAdminWithdrawalsHref({
                    ...filters,
                    after: result.nextCursor,
                  })}
                  variant="subtle"
                >
                  Demandes plus anciennes
                </ActionLink>
              ) : null}
            </nav>
          ) : null}
        </section>
      </AppPage>
    </AppShell>
  );
}
