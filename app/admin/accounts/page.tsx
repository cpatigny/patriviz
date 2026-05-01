import { Link2, ShieldCheck, UsersRound } from 'lucide-react';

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
import {
  ACCOUNT_ACCESS_STATES,
  listAdminAccounts,
} from '@/lib/auth/accounts-admin-repository';
import { ACCOUNT_ACCESS_LABELS } from '@/lib/constants/admin';
import { USER_ROLE_LABELS } from '@/lib/constants/auth';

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

function getAccountRoleLabel(role: string) {
  return USER_ROLE_LABELS[role as keyof typeof USER_ROLE_LABELS];
}

export default async function AdminAccountsPage() {
  const user = await requireAuthenticatedAdminAppUser();
  const accounts = await listAdminAccounts();

  return (
    <AppShell user={user}>
      <AppPage>
        <AdminPageHeader
          eyebrow="Administration"
          title="Comptes connectés"
          description="Cette vue recense les identités Google déjà persistées dans Patriviz, le profil propriétaire auquel elles sont rattachées et leur statut d’accès actuel."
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
            <>
              <AdminResponsiveList hideFromClassName="min-[1100px]:hidden">
                {accounts.map((account) =>
                  (() => {
                    const profileName =
                      account.profile.displayName ?? 'Profil sans nom';
                    const accountName = account.name ?? 'Nom non renseigné';
                    const showsAccountName = accountName !== profileName;

                    return (
                      <AdminResponsiveListItem
                        key={account.id}
                        value={account.id}
                        detailLabel="Détails du compte"
                        summary={
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-semibold leading-6 text-white">
                              {account.email ?? 'Adresse non renseignée'}
                            </p>
                            <Badge variant="surface" className="w-fit">
                              <ShieldCheck
                                aria-hidden="true"
                                className="h-3.5 w-3.5"
                              />
                              {getAccountRoleLabel(account.role)}
                            </Badge>
                          </div>
                        }
                        details={
                          <>
                            <AdminResponsiveDataRow label="Profil">
                              <span className="text-zinc-300">
                                {profileName}
                              </span>
                            </AdminResponsiveDataRow>
                            {showsAccountName ? (
                              <AdminResponsiveDataRow label="Nom du compte">
                                <span className="text-zinc-300">
                                  {accountName}
                                </span>
                              </AdminResponsiveDataRow>
                            ) : null}
                            <AdminResponsiveDataRow label="Accès">
                              <Badge
                                variant={getAccessBadgeVariant(
                                  account.accessState,
                                )}
                                className="w-fit whitespace-nowrap"
                              >
                                <Link2
                                  aria-hidden="true"
                                  className="h-3.5 w-3.5"
                                />
                                {getAccessLabel(account.accessState)}
                              </Badge>
                            </AdminResponsiveDataRow>
                          </>
                        }
                      />
                    );
                  })(),
                )}
              </AdminResponsiveList>

              <div className="hidden min-[1100px]:block">
                <AdminTable>
                  <colgroup>
                    <col className="w-[34%]" />
                    <col className="w-[18%]" />
                    <col className="w-[28%]" />
                    <col className="w-[20%]" />
                  </colgroup>
                  <AdminTableHeader>
                    <AdminTableRow>
                      <AdminTableHead scope="col">E-mail</AdminTableHead>
                      <AdminTableHead scope="col" className="whitespace-nowrap">
                        Rôle
                      </AdminTableHead>
                      <AdminTableHead scope="col">Profil</AdminTableHead>
                      <AdminTableHead scope="col" className="whitespace-nowrap">
                        Accès
                      </AdminTableHead>
                    </AdminTableRow>
                  </AdminTableHeader>
                  <AdminTableBody>
                    {accounts.map((account) => (
                      <AdminTableRow key={account.id}>
                        <AdminTableCell className="text-sm font-medium text-white">
                          {account.email ?? 'Adresse non renseignée'}
                        </AdminTableCell>
                        <AdminTableCell>
                          <Badge variant="surface">
                            <ShieldCheck
                              aria-hidden="true"
                              className="h-3.5 w-3.5"
                            />
                            {getAccountRoleLabel(account.role)}
                          </Badge>
                        </AdminTableCell>
                        <AdminTableCell>
                          <p className="text-sm font-medium text-white">
                            {account.profile.displayName ?? 'Profil sans nom'}
                          </p>
                        </AdminTableCell>
                        <AdminTableCell>
                          <Badge
                            variant={getAccessBadgeVariant(account.accessState)}
                            className="whitespace-nowrap"
                          >
                            <Link2 aria-hidden="true" className="h-3.5 w-3.5" />
                            {getAccessLabel(account.accessState)}
                          </Badge>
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
