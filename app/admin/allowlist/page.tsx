import type { Metadata } from 'next';
import { UserRoundCheck } from 'lucide-react';

import { AppPage } from '@/components/app/app-page';
import { AppShell } from '@/components/app/app-shell';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import {
  AdminResponsiveDataRow,
  AdminResponsiveList,
  AdminResponsiveListItem,
} from '@/components/admin/admin-responsive-list';
import { AdminTableCard } from '@/components/admin/admin-table-card';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { requireAuthenticatedAdminAppUser } from '@/lib/auth/app-shell-runtime';
import { normalizeEmail } from '@/lib/auth/email';
import { listAllowlistEntries } from '@/lib/auth/allowlist-admin-repository';

import { AddAllowlistEntryDialog } from './add-allowlist-entry-dialog';
import { RemoveAllowlistEntryButton } from './remove-allowlist-entry-button';

const ADMIN_DATE_FORMATTER = new Intl.DateTimeFormat('fr-FR', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

export const metadata: Metadata = {
  title: 'Comptes autorisés',
  robots: {
    index: false,
    follow: false,
  },
};

function formatAdminDate(date: Date) {
  return ADMIN_DATE_FORMATTER.format(date);
}

export default async function AdminAllowlistPage() {
  const user = await requireAuthenticatedAdminAppUser();
  const currentAdminEmail = normalizeEmail(user.email);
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
              <AdminResponsiveList hideFromClassName="min-[61.25rem]:hidden">
                {entries.map((entry) => (
                  <AdminResponsiveListItem
                    key={entry.id}
                    value={entry.id}
                    detailLabel="Détails de l’accès"
                    actions={
                      <RemoveAllowlistEntryButton
                        entryId={entry.id}
                        isCurrentAdminEntry={entry.email === currentAdminEmail}
                      />
                    }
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

              <div className="hidden min-[61.25rem]:block">
                <Table className="divide-y divide-border">
                  <colgroup>
                    <col className="w-[28%]" />
                    <col className="w-[30%]" />
                    <col className="w-[15%]" />
                    <col className="w-[15%]" />
                    <col className="w-[12%]" />
                  </colgroup>
                  <TableHeader>
                    <TableRow>
                      <TableHead scope="col" className="px-6">
                        E-mail
                      </TableHead>
                      <TableHead scope="col" className="min-w-[10rem] px-6">
                        Note
                      </TableHead>
                      <TableHead scope="col" className="px-6 whitespace-nowrap">
                        Ajouté le
                      </TableHead>
                      <TableHead scope="col" className="px-6 whitespace-nowrap">
                        Mis à jour
                      </TableHead>
                      <TableHead scope="col" className="px-6 whitespace-nowrap">
                        Actions
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody className="[&_tr]:border-border bg-transparent">
                    {entries.map((entry) => (
                      <TableRow key={entry.id} className="border-border">
                        <TableCell className="px-6 py-4 text-sm font-medium text-white">
                          {entry.email}
                        </TableCell>
                        <TableCell className="min-w-[10rem] px-6 py-4 whitespace-normal text-sm text-zinc-400">
                          {entry.note ?? '—'}
                        </TableCell>
                        <TableCell className="px-6 py-4 whitespace-nowrap text-sm text-zinc-400">
                          {formatAdminDate(entry.createdAt)}
                        </TableCell>
                        <TableCell className="px-6 py-4 whitespace-nowrap text-sm text-zinc-400">
                          {formatAdminDate(entry.updatedAt)}
                        </TableCell>
                        <TableCell className="px-6 py-4 whitespace-nowrap">
                          <div className="flex justify-end">
                            <RemoveAllowlistEntryButton
                              entryId={entry.id}
                              isCurrentAdminEntry={
                                entry.email === currentAdminEmail
                              }
                            />
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </>
          ) : null}
        </AdminTableCard>
      </AppPage>
    </AppShell>
  );
}
