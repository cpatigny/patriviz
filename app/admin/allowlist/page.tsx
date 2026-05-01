import { UserRoundCheck } from 'lucide-react';

import { AppPage } from '@/components/app/app-page';
import { AppShell } from '@/components/app/app-shell';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import {
  AdminResponsiveDataRow,
  AdminResponsiveList,
  AdminResponsiveListItem,
} from '@/components/admin/admin-responsive-list';
import {
  AdminTable,
  AdminTableBody,
  AdminTableCell,
  AdminTableHead,
  AdminTableHeader,
  AdminTableRow,
} from '@/components/admin/admin-table';
import { AdminTableCard } from '@/components/admin/admin-table-card';
import { Badge } from '@/components/ui/badge';
import { requireAuthenticatedAdminAppUser } from '@/lib/auth/app-shell-runtime';
import { listAllowlistEntries } from '@/lib/auth/allowlist-admin-repository';

import { AddAllowlistEntryDialog } from './add-allowlist-entry-dialog';
import { RemoveAllowlistEntryButton } from './remove-allowlist-entry-button';

function formatAdminDate(date: Date) {
  return new Intl.DateTimeFormat('fr-FR', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export default async function AdminAllowlistPage() {
  const user = await requireAuthenticatedAdminAppUser();
  const entries = await listAllowlistEntries();

  return (
    <AppShell user={user}>
      <AppPage>
        <AdminPageHeader
          eyebrow="Administration"
          title="Comptes autorisés"
          description="Cette vue centralise les adresses actuellement autorisées à accéder à Patriviz. Elle permet d’ajouter ou de retirer un compte depuis la même interface."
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
            <>
              <AdminResponsiveList hideFromClassName="min-[980px]:hidden">
                {entries.map((entry) => (
                  <AdminResponsiveListItem
                    key={entry.id}
                    value={entry.id}
                    detailLabel="Détails de l’accès"
                    actions={<RemoveAllowlistEntryButton entryId={entry.id} />}
                    rowClassName="items-center"
                    summaryClassName="flex min-h-9 items-center"
                    summary={
                      <div>
                        <p className="text-sm font-semibold leading-6 text-white">
                          {entry.email}
                        </p>
                      </div>
                    }
                    details={
                      <>
                        {entry.note ? (
                          <AdminResponsiveDataRow label="Note">
                            <span className="text-zinc-300">{entry.note}</span>
                          </AdminResponsiveDataRow>
                        ) : null}
                        <AdminResponsiveDataRow label="Ajouté le">
                          <span className="text-zinc-300">
                            {formatAdminDate(entry.createdAt)}
                          </span>
                        </AdminResponsiveDataRow>
                        <AdminResponsiveDataRow label="Mis à jour">
                          <span className="text-zinc-300">
                            {formatAdminDate(entry.updatedAt)}
                          </span>
                        </AdminResponsiveDataRow>
                      </>
                    }
                  />
                ))}
              </AdminResponsiveList>

              <div className="hidden min-[980px]:block">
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
                        <AdminTableCell className="min-w-[10rem] whitespace-normal text-sm text-zinc-400">
                          {entry.note ?? 'Aucune note'}
                        </AdminTableCell>
                        <AdminTableCell className="whitespace-nowrap text-sm text-zinc-400">
                          {formatAdminDate(entry.createdAt)}
                        </AdminTableCell>
                        <AdminTableCell className="whitespace-nowrap text-sm text-zinc-400">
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
              </div>
            </>
          ) : null}
        </AdminTableCard>
      </AppPage>
    </AppShell>
  );
}
