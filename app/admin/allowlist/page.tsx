import { ArrowLeft, UserRoundCheck } from 'lucide-react';

import { auth } from '@/auth';
import { ActionLink } from '@/components/ui/action';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { requireAdminAccess } from '@/lib/auth/admin';
import { listAllowlistEntries } from '@/lib/auth/allowlist-admin-repository';
import { APP_ROUTES } from '@/lib/constants/routes';

import { AddAllowlistEntryDialog } from './add-allowlist-entry-dialog';
import { RemoveAllowlistEntryButton } from './remove-allowlist-entry-button';

function formatAdminDate(date: Date) {
  return new Intl.DateTimeFormat('fr-FR', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export default async function AdminAllowlistPage() {
  const session = await auth();
  await requireAdminAccess(session?.user?.email);
  const entries = await listAllowlistEntries();

  return (
    <main className="min-h-screen bg-app-page text-white">
      <div className="mx-auto flex min-h-screen w-full max-w-7xl flex-col gap-8 px-6 py-6 lg:gap-10 lg:px-10 lg:py-10">
        <header className="flex flex-col gap-6 border-b border-app-border pb-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-3xl space-y-4">
            <div className="space-y-2">
              <p className="text-app-accent text-xs font-semibold uppercase tracking-[0.18em]">
                Administration
              </p>
              <h1 className="text-balance text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                Comptes autorisés
              </h1>
            </div>
            <p className="max-w-2xl text-sm leading-7 text-zinc-400 sm:text-base">
              Cette vue centralise les adresses actuellement autorisées à
              accéder à Patriviz. Elle permet d’ajouter ou de retirer un compte
              depuis la même interface.
            </p>
          </div>

          <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
            <ActionLink
              href={APP_ROUTES.dashboard}
              iconStart={
                <ArrowLeft
                  aria-hidden="true"
                  className="h-4 w-4 transition-transform duration-200 ease-out group-hover:-translate-x-0.5"
                />
              }
            >
              Retour au tableau de bord
            </ActionLink>
          </div>
        </header>

        <Card className="overflow-hidden">
          <CardHeader
            layout="split"
            className="border-b border-app-border px-6 py-6"
          >
            <div className="space-y-3">
              <CardLabel>Accès autorisés</CardLabel>
              <div className="space-y-2">
                <CardTitle size="xl">Adresses e-mail autorisées</CardTitle>
                <CardDescription className="max-w-2xl">
                  Les retraits bloquent les prochaines connexions sans couper
                  les sessions déjà ouvertes.
                </CardDescription>
              </div>
            </div>

            <div className="flex w-full flex-col items-start gap-3 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:justify-end">
              <Badge>
                <UserRoundCheck aria-hidden="true" className="h-3.5 w-3.5" />
                {entries.length} entrée{entries.length > 1 ? 's' : ''}
              </Badge>
              <AddAllowlistEntryDialog />
            </div>
          </CardHeader>

          {entries.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full divide-y divide-app-border">
                <colgroup>
                  <col className="w-[28%]" />
                  <col className="w-[30%]" />
                  <col className="w-[15%]" />
                  <col className="w-[15%]" />
                  <col className="w-[12%]" />
                </colgroup>
                <thead className="bg-app-fill-subtle">
                  <tr>
                    <th
                      scope="col"
                      className="text-app-text-muted px-6 py-3 text-left text-xs font-medium uppercase tracking-[0.14em]"
                    >
                      E-mail
                    </th>
                    <th
                      scope="col"
                      className="text-app-text-muted min-w-[10rem] px-6 py-3 text-left text-xs font-medium uppercase tracking-[0.14em]"
                    >
                      Note
                    </th>
                    <th
                      scope="col"
                      className="text-app-text-muted px-6 py-3 text-left text-xs font-medium uppercase tracking-[0.14em] whitespace-nowrap"
                    >
                      Ajouté le
                    </th>
                    <th
                      scope="col"
                      className="text-app-text-muted px-6 py-3 text-left text-xs font-medium uppercase tracking-[0.14em] whitespace-nowrap"
                    >
                      Mis à jour
                    </th>
                    <th
                      scope="col"
                      className="text-app-text-muted px-6 py-3 text-right text-xs font-medium uppercase tracking-[0.14em] whitespace-nowrap"
                    >
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-app-border bg-transparent">
                  {entries.map((entry) => (
                    <tr
                      key={entry.id}
                      className="transition-colors hover:bg-app-fill-subtle"
                    >
                      <td className="px-6 py-4 text-sm font-medium text-white">
                        {entry.email}
                      </td>
                      <td className="min-w-[10rem] px-6 py-4 text-sm text-zinc-400">
                        {entry.note ?? 'Aucune note'}
                      </td>
                      <td className="px-6 py-4 text-sm text-zinc-400 whitespace-nowrap">
                        {formatAdminDate(entry.createdAt)}
                      </td>
                      <td className="px-6 py-4 text-sm text-zinc-400 whitespace-nowrap">
                        {formatAdminDate(entry.updatedAt)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex justify-end">
                          <RemoveAllowlistEntryButton entryId={entry.id} />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="px-6 py-10">
              <p className="text-sm leading-6 text-zinc-400">
                Aucune adresse n’est encore présente dans la liste des accès
                autorisés.
              </p>
            </div>
          )}
        </Card>
      </div>
    </main>
  );
}
