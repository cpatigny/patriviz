import { ArrowLeft, UserRoundCheck } from 'lucide-react';

import { auth } from '@/auth';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import {
  AdminTable,
  AdminTableBody,
  AdminTableCell,
  AdminTableHead,
  AdminTableHeader,
  AdminTableRow,
} from '@/components/admin/admin-table';
import { AdminTableCard } from '@/components/admin/admin-table-card';
import { ActionLink } from '@/components/ui/action';
import { Badge } from '@/components/ui/badge';
import { requireAdminAccess } from '@/lib/auth/admin-runtime';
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
    <main className="min-h-screen bg-background text-white">
      <div className="mx-auto flex min-h-screen w-full max-w-7xl flex-col gap-8 px-6 py-6 lg:gap-10 lg:px-10 lg:py-10">
        <AdminPageHeader
          eyebrow="Administration"
          title="Comptes autorisés"
          description="Cette vue centralise les adresses actuellement autorisées à accéder à Patriviz. Elle permet d’ajouter ou de retirer un compte depuis la même interface."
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
          eyebrow="Accès autorisés"
          title="Adresses e-mail autorisées"
          description="Les retraits bloquent les prochaines connexions sans couper les sessions déjà ouvertes."
          emptyMessage="Aucune adresse n’est encore présente dans la liste des accès autorisés."
          actions={
            <>
              <Badge>
                <UserRoundCheck aria-hidden="true" className="h-3.5 w-3.5" />
                {entries.length} entrée{entries.length > 1 ? 's' : ''}
              </Badge>
              <AddAllowlistEntryDialog />
            </>
          }
        >
          {entries.length > 0 ? (
            <AdminTable>
              <colgroup>
                <col className="w-[28%]" />
                <col className="w-[30%]" />
                <col className="w-[15%]" />
                <col className="w-[15%]" />
                <col className="w-[12%]" />
              </colgroup>
              <AdminTableHeader>
                <AdminTableRow>
                  <AdminTableHead scope="col">E-mail</AdminTableHead>
                  <AdminTableHead scope="col" className="min-w-[10rem]">
                    Note
                  </AdminTableHead>
                  <AdminTableHead scope="col" className="whitespace-nowrap">
                    Ajouté le
                  </AdminTableHead>
                  <AdminTableHead scope="col" className="whitespace-nowrap">
                    Mis à jour
                  </AdminTableHead>
                  <AdminTableHead scope="col" className="whitespace-nowrap">
                    Actions
                  </AdminTableHead>
                </AdminTableRow>
              </AdminTableHeader>
              <AdminTableBody>
                {entries.map((entry) => (
                  <AdminTableRow key={entry.id}>
                    <AdminTableCell className="text-sm font-medium text-white">
                      {entry.email}
                    </AdminTableCell>
                    <AdminTableCell className="min-w-[10rem] text-sm text-zinc-400 whitespace-normal">
                      {entry.note ?? 'Aucune note'}
                    </AdminTableCell>
                    <AdminTableCell className="text-sm text-zinc-400 whitespace-nowrap">
                      {formatAdminDate(entry.createdAt)}
                    </AdminTableCell>
                    <AdminTableCell className="text-sm text-zinc-400 whitespace-nowrap">
                      {formatAdminDate(entry.updatedAt)}
                    </AdminTableCell>
                    <AdminTableCell className="whitespace-nowrap">
                      <div className="flex justify-end">
                        <RemoveAllowlistEntryButton entryId={entry.id} />
                      </div>
                    </AdminTableCell>
                  </AdminTableRow>
                ))}
              </AdminTableBody>
            </AdminTable>
          ) : null}
        </AdminTableCard>
      </div>
    </main>
  );
}
