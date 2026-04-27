import { ArrowLeft, Link2, ShieldCheck, UsersRound } from 'lucide-react';

import { auth } from '@/auth';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import { AdminTableCard } from '@/components/admin/admin-table-card';
import { ActionLink } from '@/components/ui/action';
import { Badge } from '@/components/ui/badge';
import { requireAdminAccess } from '@/lib/auth/admin';
import {
  ACCOUNT_ACCESS_STATES,
  listAdminAccounts,
} from '@/lib/auth/accounts-admin-repository';
import { ACCOUNT_ACCESS_LABELS } from '@/lib/constants/admin';
import { USER_ROLE_LABELS } from '@/lib/constants/auth';
import { APP_ROUTES } from '@/lib/constants/routes';

function getAccessBadgeVariant(accessState: string) {
  switch (accessState) {
    case ACCOUNT_ACCESS_STATES.allowlisted:
      return 'accent';
    case ACCOUNT_ACCESS_STATES.bootstrap:
      return 'surface';
    default:
      return 'danger';
  }
}

function getAccessLabel(accessState: string) {
  switch (accessState) {
    case ACCOUNT_ACCESS_STATES.allowlisted:
      return ACCOUNT_ACCESS_LABELS.allowlisted;
    case ACCOUNT_ACCESS_STATES.bootstrap:
      return ACCOUNT_ACCESS_LABELS.bootstrap;
    default:
      return ACCOUNT_ACCESS_LABELS.removed;
  }
}

export default async function AdminAccountsPage() {
  const session = await auth();
  await requireAdminAccess(session?.user?.email);
  const accounts = await listAdminAccounts();

  return (
    <main className="min-h-screen bg-app-page text-white">
      <div className="mx-auto flex min-h-screen w-full max-w-7xl flex-col gap-8 px-6 py-6 lg:gap-10 lg:px-10 lg:py-10">
        <AdminPageHeader
          eyebrow="Administration"
          title="Comptes connectés"
          description="Cette vue recense les identités Google déjà persistées dans Patriviz, le profil propriétaire auquel elles sont rattachées et leur statut d’accès actuel."
          actions={
            <ActionLink
              href={APP_ROUTES.admin}
              variant="subtle"
              iconStart={
                <ArrowLeft
                  aria-hidden="true"
                  className="h-4 w-4 transition-transform duration-200 ease-out group-hover:-translate-x-0.5"
                />
              }
            >
              Retour à l’administration
            </ActionLink>
          }
        />

        <AdminTableCard
          eyebrow="Comptes"
          title="Identités persistées"
          description="Chaque compte de connexion est lié à un profil Patriviz stable. Les futures données métier devront appartenir à ce profil plutôt qu’à l’identité Google elle-même."
          emptyMessage="Aucun compte n’a encore été persisté via la connexion Google."
          actions={
            <Badge>
              <UsersRound aria-hidden="true" className="h-3.5 w-3.5" />
              {accounts.length} compte{accounts.length > 1 ? 's' : ''}
            </Badge>
          }
        >
          {accounts.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full divide-y divide-app-border">
                <colgroup>
                  <col className="w-[24%]" />
                  <col className="w-[28%]" />
                  <col className="w-[14%]" />
                  <col className="w-[22%]" />
                  <col className="w-[12%]" />
                </colgroup>
                <thead className="bg-app-fill-subtle">
                  <tr>
                    <th
                      scope="col"
                      className="text-app-text-muted px-6 py-3 text-left text-xs font-medium uppercase tracking-[0.14em]"
                    >
                      Nom
                    </th>
                    <th
                      scope="col"
                      className="text-app-text-muted px-6 py-3 text-left text-xs font-medium uppercase tracking-[0.14em]"
                    >
                      E-mail
                    </th>
                    <th
                      scope="col"
                      className="text-app-text-muted px-6 py-3 text-left text-xs font-medium uppercase tracking-[0.14em] whitespace-nowrap"
                    >
                      Rôle
                    </th>
                    <th
                      scope="col"
                      className="text-app-text-muted px-6 py-3 text-left text-xs font-medium uppercase tracking-[0.14em]"
                    >
                      Titulaire
                    </th>
                    <th
                      scope="col"
                      className="text-app-text-muted px-6 py-3 text-left text-xs font-medium uppercase tracking-[0.14em] whitespace-nowrap"
                    >
                      Accès
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-app-border bg-transparent">
                  {accounts.map((account) => (
                    <tr
                      key={account.id}
                      className="transition-colors hover:bg-app-fill-subtle"
                    >
                      <td className="px-6 py-4 text-sm font-medium text-white">
                        {account.name ?? 'Nom non renseigné'}
                      </td>
                      <td className="px-6 py-4 text-sm text-zinc-300">
                        {account.email ?? 'Adresse non renseignée'}
                      </td>
                      <td className="px-6 py-4">
                        <Badge variant="surface">
                          <ShieldCheck
                            aria-hidden="true"
                            className="h-3.5 w-3.5"
                          />
                          {
                            USER_ROLE_LABELS[
                              account.role as keyof typeof USER_ROLE_LABELS
                            ]
                          }
                        </Badge>
                      </td>
                      <td className="px-6 py-4">
                        <p className="text-sm font-medium text-white">
                          {account.profile.displayName ?? 'Profil sans nom'}
                        </p>
                      </td>
                      <td className="px-6 py-4">
                        <Badge
                          variant={getAccessBadgeVariant(account.accessState)}
                          className="whitespace-nowrap"
                        >
                          <Link2 aria-hidden="true" className="h-3.5 w-3.5" />
                          {getAccessLabel(account.accessState)}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </AdminTableCard>
      </div>
    </main>
  );
}
