import type { Metadata } from 'next';
import { Link2, ShieldCheck, UsersRound } from 'lucide-react';
import Link from 'next/link';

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
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
} from '@/components/ui/pagination';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { requireAuthenticatedAdminAppUser } from '@/lib/auth/app-shell-runtime';
import {
  ACCOUNT_ACCESS_STATES,
  listAdminAccountPage,
} from '@/lib/auth/accounts-admin-repository';
import { ACCOUNT_ACCESS_LABELS } from '@/lib/constants/admin';
import { USER_ROLE_LABELS } from '@/lib/constants/auth';
import { APP_ROUTES } from '@/lib/constants/routes';

const ADMIN_ACCOUNTS_PAGE_QUERY_PARAM = 'page';
const ADMIN_ACCOUNTS_PAGE_SIZE = 20;

type AdminAccountsPageProps = {
  searchParams?: Promise<{
    page?: string | string[];
  }>;
};

export const metadata: Metadata = {
  title: 'Comptes connectés',
  robots: {
    index: false,
    follow: false,
  },
};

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

export default async function AdminAccountsPage({
  searchParams = Promise.resolve({}),
}: AdminAccountsPageProps) {
  const [{ page }, user] = await Promise.all([
    searchParams,
    requireAuthenticatedAdminAppUser(),
  ]);
  const accountPage = await listAdminAccountPage({
    currentPage: normalizeAdminAccountsPage(page),
    pageSize: ADMIN_ACCOUNTS_PAGE_SIZE,
  });
  const accounts = accountPage.items;

  return (
    <AppShell user={user}>
      <AppPage>
        <AdminPageHeader
          eyebrow="Administration"
          title="Comptes connectés"
          description="Retrouvez ici les comptes déjà reliés à Patriviz, le profil auquel ils appartiennent et leur niveau d’accès actuel."
        />

        <AdminTableCard
          eyebrow="Comptes"
          title="Comptes enregistrés"
          description="Chaque compte connecté est rattaché à un profil Patriviz. Cette vue vous aide à vérifier rapidement à qui il appartient et s’il peut encore accéder à l’application."
          emptyMessage="Aucun compte n’a encore été persisté via la connexion Google."
          actions={
            <Badge>
              <UsersRound aria-hidden="true" className="h-3.5 w-3.5" />
              {accountPage.totalCount} compte
              {accountPage.totalCount > 1 ? 's' : ''}
            </Badge>
          }
        >
          {accounts.length > 0 ? (
            <>
              <AdminResponsiveList hideFromClassName="min-[68.75rem]:hidden">
                {accounts.map((account) => {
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
                            <span className="text-zinc-300">{profileName}</span>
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
                })}
              </AdminResponsiveList>

              <div className="hidden min-[68.75rem]:block">
                <Table className="divide-y divide-border">
                  <colgroup>
                    <col className="w-[34%]" />
                    <col className="w-[18%]" />
                    <col className="w-[28%]" />
                    <col className="w-[20%]" />
                  </colgroup>
                  <TableHeader>
                    <TableRow>
                      <TableHead scope="col" className="px-6">
                        E-mail
                      </TableHead>
                      <TableHead scope="col" className="px-6 whitespace-nowrap">
                        Rôle
                      </TableHead>
                      <TableHead scope="col" className="px-6">
                        Profil
                      </TableHead>
                      <TableHead scope="col" className="px-6 whitespace-nowrap">
                        Accès
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody className="[&_tr]:border-border bg-transparent">
                    {accounts.map((account) => (
                      <TableRow key={account.id} className="border-border">
                        <TableCell className="px-6 py-4 text-sm font-medium text-white">
                          {account.email ?? 'Adresse non renseignée'}
                        </TableCell>
                        <TableCell className="px-6 py-4">
                          <Badge variant="surface">
                            <ShieldCheck
                              aria-hidden="true"
                              className="h-3.5 w-3.5"
                            />
                            {getAccountRoleLabel(account.role)}
                          </Badge>
                        </TableCell>
                        <TableCell className="px-6 py-4">
                          <p className="text-sm font-medium text-white">
                            {account.profile.displayName ?? 'Profil sans nom'}
                          </p>
                        </TableCell>
                        <TableCell className="px-6 py-4">
                          <Badge
                            variant={getAccessBadgeVariant(account.accessState)}
                            className="whitespace-nowrap"
                          >
                            <Link2 aria-hidden="true" className="h-3.5 w-3.5" />
                            {getAccessLabel(account.accessState)}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </>
          ) : null}
        </AdminTableCard>

        <AdminAccountsPagination
          currentPage={accountPage.currentPage}
          pageCount={accountPage.pageCount}
        />
      </AppPage>
    </AppShell>
  );
}

function AdminAccountsPagination({
  currentPage,
  pageCount,
}: {
  currentPage: number;
  pageCount: number;
}) {
  const pages = getAdminAccountsPaginationPages(currentPage, pageCount);
  let ellipsisCount = 0;

  if (pageCount <= 1) {
    return null;
  }

  return (
    <Pagination>
      <PaginationContent>
        <PaginationItem>
          <AdminAccountsPaginationLink
            ariaLabel="Page précédente"
            disabled={currentPage <= 1}
            href={getAdminAccountsPageHref(currentPage - 1)}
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
              <AdminAccountsPaginationLink
                ariaLabel={`Page ${paginationPage}`}
                current={paginationPage === currentPage}
                href={getAdminAccountsPageHref(paginationPage)}
                text={String(paginationPage)}
              />
            </PaginationItem>
          ),
        )}
        <PaginationItem>
          <AdminAccountsPaginationLink
            ariaLabel="Page suivante"
            disabled={currentPage >= pageCount}
            href={getAdminAccountsPageHref(currentPage + 1)}
            text="Suivant"
          />
        </PaginationItem>
      </PaginationContent>
    </Pagination>
  );
}

function AdminAccountsPaginationLink({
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

function normalizeAdminAccountsPage(value: string | string[] | undefined) {
  const parsedPage = Number.parseInt(
    Array.isArray(value) ? (value[0] ?? '1') : (value ?? '1'),
    10,
  );

  return Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
}

function getAdminAccountsPageHref(page: number) {
  if (page <= 1) {
    return APP_ROUTES.adminAccounts;
  }

  return `${APP_ROUTES.adminAccounts}?${ADMIN_ACCOUNTS_PAGE_QUERY_PARAM}=${page}`;
}

function getAdminAccountsPaginationPages(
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
