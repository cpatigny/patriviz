import type { Metadata } from 'next';
import { Eye, ShieldCheck, UsersRound } from 'lucide-react';
import Link from 'next/link';

import { AdminPageHeader } from '@/components/admin/admin-page-header';
import {
  AdminResponsiveDataRow,
  AdminResponsiveList,
  AdminResponsiveListItem,
} from '@/components/admin/admin-responsive-list';
import { AdminTableCard } from '@/components/admin/admin-table-card';
import { AppPage } from '@/components/app/app-page';
import { AppShell } from '@/components/app/app-shell';
import { Badge } from '@/components/ui/badge';
import { DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import { ResponsiveHelp } from '@/components/ui/help';
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
} from '@/components/ui/pagination';
import {
  RowActionsMenu,
  RowActionsMenuItem,
} from '@/components/ui/row-actions';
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
  listAdminAccountPage,
  type AdminAccountEntry,
} from '@/lib/auth/accounts-admin-repository';
import { requireCurrentProfile } from '@/lib/auth/profile-runtime';
import {
  findSensitiveAuthReadinessByUserId,
  SENSITIVE_AUTH_PURPOSES,
} from '@/lib/auth/sensitive-auth-store';
import {
  USER_ROLES,
  USER_ROLE_LABELS,
  USER_STATUSES,
  USER_STATUS_LABELS,
} from '@/lib/constants/auth';
import { APP_ROUTES, getAdminAccountRoute } from '@/lib/constants/routes';
import {
  getAdminUserForceSignOutSensitiveAction,
  getAdminUserRoleSensitiveAction,
  getAdminUserStatusSensitiveAction,
  normalizeSensitiveActionReturnValue,
} from '@/lib/constants/sensitive-actions';

import { AdminUserForceSignOutForm } from './admin-user-force-sign-out-form';
import { AdminUserRoleForm } from './admin-user-role-form';
import { AdminUserStatusForm } from './admin-user-status-form';
import { AdminUsersSearchForm } from './admin-users-search-form';

const ADMIN_USERS_ADMIN_PAGE_QUERY_PARAM = 'adminPage';
const ADMIN_USERS_ADMIN_SEARCH_QUERY_PARAM = 'adminQ';
const ADMIN_USERS_USER_SEARCH_QUERY_PARAM = 'userQ';
const ADMIN_USERS_USER_PAGE_QUERY_PARAM = 'userPage';
const ADMIN_ACCOUNTS_PAGE_SIZE = 20;

type AdminAccountsPageProps = {
  searchParams?: Promise<{
    adminPage?: string | string[];
    adminQ?: string | string[];
    sensitiveAction?: string | string[];
    userQ?: string | string[];
    userPage?: string | string[];
  }>;
};

export const metadata: Metadata = {
  title: 'Utilisateurs',
  robots: {
    index: false,
    follow: false,
  },
};

export default async function AdminAccountsPage({
  searchParams = Promise.resolve({}),
}: AdminAccountsPageProps) {
  const [{ adminPage, adminQ, sensitiveAction, userPage, userQ }, user] =
    await Promise.all([searchParams, requireAuthenticatedAdminAppUser()]);
  const adminSearchQuery = normalizeAdminUsersSearchQuery(adminQ);
  const userSearchQuery = normalizeAdminUsersSearchQuery(userQ);
  const requestedSensitiveAction = normalizeSensitiveActionReturnValue(
    normalizeSearchParamValue(sensitiveAction),
  );
  const [adminAccountPage, userAccountPage, currentProfile] = await Promise.all(
    [
      listAdminAccountPage({
        currentPage: normalizeAdminAccountsPage(adminPage),
        pageSize: ADMIN_ACCOUNTS_PAGE_SIZE,
        query: adminSearchQuery,
        role: USER_ROLES.admin,
      }),
      listAdminAccountPage({
        currentPage: normalizeAdminAccountsPage(userPage),
        pageSize: ADMIN_ACCOUNTS_PAGE_SIZE,
        query: userSearchQuery,
        role: USER_ROLES.user,
      }),
      requireCurrentProfile(),
    ],
  );
  const sensitiveAuthReadiness = await findSensitiveAuthReadinessByUserId({
    purpose: SENSITIVE_AUTH_PURPOSES.adminUserManagement,
    userId: currentProfile.userId,
  });
  const sensitiveAuthReady = Boolean(sensitiveAuthReadiness);
  const sensitiveAuthExpiresAt = sensitiveAuthReadiness?.expiresAt ?? null;

  return (
    <AppShell user={user}>
      <AppPage>
        <AdminPageHeader
          eyebrow="Administration"
          title="Utilisateurs"
          description="Retrouvez ici les utilisateurs Patriviz, séparés entre administrateurs et comptes standards."
        />

        <AdminAccountsRoleCard
          accounts={adminAccountPage.items}
          adminCount={adminAccountPage.adminCount}
          badgeText={`${adminAccountPage.totalCount} admin${adminAccountPage.totalCount > 1 ? 's' : ''}`}
          currentUserId={currentProfile.userId}
          currentUserRole={user.role}
          description="Comptes qui peuvent accéder aux pages d'administration et modifier les droits des autres utilisateurs."
          emptyMessage="Aucun administrateur sur cette page."
          pageParam={ADMIN_USERS_ADMIN_PAGE_QUERY_PARAM}
          paginationSearchQuery={adminSearchQuery}
          paginationState={adminAccountPage}
          preservedSearchQuery={userSearchQuery}
          preservedSearchQueryParam={ADMIN_USERS_USER_SEARCH_QUERY_PARAM}
          searchPlaceholder="Rechercher par e-mail ou nom"
          searchQuery={adminSearchQuery}
          searchQueryParam={ADMIN_USERS_ADMIN_SEARCH_QUERY_PARAM}
          requestedSensitiveAction={requestedSensitiveAction}
          sensitiveAuthExpiresAt={
            sensitiveAuthReady && sensitiveAuthExpiresAt
              ? sensitiveAuthExpiresAt.toISOString()
              : null
          }
          sensitiveAuthReady={sensitiveAuthReady}
          title="Administrateurs"
        />

        <AdminAccountsRoleCard
          accounts={userAccountPage.items}
          adminCount={adminAccountPage.adminCount}
          badgeText={`${userAccountPage.totalCount} utilisateur${userAccountPage.totalCount > 1 ? 's' : ''}`}
          currentUserId={currentProfile.userId}
          currentUserRole={user.role}
          description="Comptes standards avec accès uniquement à leur espace Patriviz personnel."
          emptyMessage="Aucun utilisateur standard sur cette page."
          pageParam={ADMIN_USERS_USER_PAGE_QUERY_PARAM}
          paginationSearchQuery={userSearchQuery}
          paginationState={userAccountPage}
          preservedSearchQuery={adminSearchQuery}
          preservedSearchQueryParam={ADMIN_USERS_ADMIN_SEARCH_QUERY_PARAM}
          searchPlaceholder="Rechercher par e-mail ou nom"
          searchQuery={userSearchQuery}
          searchQueryParam={ADMIN_USERS_USER_SEARCH_QUERY_PARAM}
          requestedSensitiveAction={requestedSensitiveAction}
          sensitiveAuthExpiresAt={
            sensitiveAuthReady && sensitiveAuthExpiresAt
              ? sensitiveAuthExpiresAt.toISOString()
              : null
          }
          sensitiveAuthReady={sensitiveAuthReady}
          title="Utilisateurs"
        />
      </AppPage>
    </AppShell>
  );
}

function AdminAccountsRoleCard({
  accounts,
  adminCount,
  badgeText,
  currentUserId,
  currentUserRole,
  description,
  emptyMessage,
  pageParam,
  paginationSearchQuery,
  paginationState,
  preservedSearchQuery,
  preservedSearchQueryParam,
  searchPlaceholder,
  searchQuery,
  searchQueryParam,
  requestedSensitiveAction,
  sensitiveAuthExpiresAt,
  sensitiveAuthReady,
  title,
}: {
  accounts: AdminAccountEntry[];
  adminCount: number;
  badgeText: string;
  currentUserId: string;
  currentUserRole: AdminAccountEntry['role'];
  description: string;
  emptyMessage: string;
  pageParam: string;
  paginationSearchQuery: string;
  paginationState: {
    currentPage: number;
    pageCount: number;
  };
  preservedSearchQuery: string;
  preservedSearchQueryParam: string;
  searchPlaceholder: string;
  searchQuery: string;
  searchQueryParam: string;
  requestedSensitiveAction: string | null;
  sensitiveAuthExpiresAt: string | null;
  sensitiveAuthReady: boolean;
  title: string;
}) {
  return (
    <AdminTableCard
      eyebrow="Gestion des utilisateurs"
      title={title}
      description={description}
      emptyMessage={emptyMessage}
      actions={
        <Badge>
          <UsersRound aria-hidden="true" className="h-3.5 w-3.5" />
          {badgeText}
        </Badge>
      }
    >
      <div className="space-y-4">
        <AdminUsersSearchForm
          key={`${searchQueryParam}:${searchQuery}`}
          pageParam={pageParam}
          placeholder={searchPlaceholder}
          queryParam={searchQueryParam}
          searchQuery={searchQuery}
        />

        {accounts.length > 0 ? (
          <>
            <AdminResponsiveList hideFromClassName="min-[68.75rem]:hidden">
              {accounts.map((account) => (
                <AdminAccountMobileItem
                  key={account.id}
                  account={account}
                  adminCount={adminCount}
                  currentUserId={currentUserId}
                  currentUserRole={currentUserRole}
                  requestedSensitiveAction={requestedSensitiveAction}
                  sensitiveAuthExpiresAt={sensitiveAuthExpiresAt}
                  sensitiveAuthReady={sensitiveAuthReady}
                />
              ))}
            </AdminResponsiveList>

            <div className="hidden min-[68.75rem]:block">
              <Table className="divide-y divide-border">
                <colgroup>
                  <col className="w-[27%]" />
                  <col className="w-[24%]" />
                  <col className="w-[16%]" />
                  <col className="w-[13%]" />
                  <col className="w-[20%]" />
                </colgroup>
                <TableHeader>
                  <TableRow>
                    <TableHead scope="col" className="px-6">
                      E-mail
                    </TableHead>
                    <TableHead scope="col" className="px-6">
                      Profil
                    </TableHead>
                    <TableHead scope="col" className="px-6">
                      Rôle
                    </TableHead>
                    <TableHead scope="col" className="px-6">
                      <span className="inline-flex items-center gap-1.5">
                        Statut
                        <ResponsiveHelp
                          label="Statut"
                          description="Actif signifie que le compte est autorisé à se connecter. Banni signifie que la connexion est bloquée, sans supprimer les données du compte."
                        />
                      </span>
                    </TableHead>
                    <TableHead scope="col" className="px-6 text-right">
                      Gestion
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="[&_tr]:border-border bg-transparent">
                  {accounts.map((account) => (
                    <AdminAccountTableRow
                      key={account.id}
                      account={account}
                      adminCount={adminCount}
                      currentUserId={currentUserId}
                      currentUserRole={currentUserRole}
                      requestedSensitiveAction={requestedSensitiveAction}
                      sensitiveAuthExpiresAt={sensitiveAuthExpiresAt}
                      sensitiveAuthReady={sensitiveAuthReady}
                    />
                  ))}
                </TableBody>
              </Table>
            </div>
            <AdminAccountsPagination
              currentPage={paginationState.currentPage}
              pageCount={paginationState.pageCount}
              pageParam={pageParam}
              searchQuery={paginationSearchQuery}
              searchQueryParam={searchQueryParam}
              preservedSearchQuery={preservedSearchQuery}
              preservedSearchQueryParam={preservedSearchQueryParam}
            />
          </>
        ) : (
          <div className="rounded-[1.5rem] border border-border bg-card px-6 py-10">
            <p className="text-sm leading-6 text-zinc-400">{emptyMessage}</p>
          </div>
        )}
      </div>
    </AdminTableCard>
  );
}

function AdminAccountMobileItem({
  account,
  adminCount,
  currentUserId,
  currentUserRole,
  requestedSensitiveAction,
  sensitiveAuthExpiresAt,
  sensitiveAuthReady,
}: {
  account: AdminAccountEntry;
  adminCount: number;
  currentUserId: string;
  currentUserRole: AdminAccountEntry['role'];
  requestedSensitiveAction: string | null;
  sensitiveAuthExpiresAt: string | null;
  sensitiveAuthReady: boolean;
}) {
  const profileName = account.profile.displayName ?? 'Profil sans nom';
  const accountName = account.name ?? 'Nom non renseigné';
  const showsAccountName = accountName !== profileName;

  return (
    <AdminResponsiveListItem
      value={account.id}
      detailLabel="Détails du compte"
      summary={
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-semibold leading-6 text-white">
            {account.email ?? 'Adresse non renseignée'}
          </p>
          <Badge variant="surface" className="w-fit">
            <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5" />
            {USER_ROLE_LABELS[account.role]}
          </Badge>
          <AdminAccountStatusBadge status={account.status} />
        </div>
      }
      details={
        <>
          <AdminResponsiveDataRow label="Profil">
            <span className="text-zinc-300">{profileName}</span>
          </AdminResponsiveDataRow>
          {showsAccountName ? (
            <AdminResponsiveDataRow label="Nom du compte">
              <span className="text-zinc-300">{accountName}</span>
            </AdminResponsiveDataRow>
          ) : null}
          <AdminResponsiveDataRow label="Statut">
            <AdminAccountStatusBadge status={account.status} />
          </AdminResponsiveDataRow>
          <AdminResponsiveDataRow label="Gestion">
            <AdminAccountManagementActions
              account={account}
              adminCount={adminCount}
              currentUserId={currentUserId}
              currentUserRole={currentUserRole}
              requestedSensitiveAction={requestedSensitiveAction}
              sensitiveAuthExpiresAt={sensitiveAuthExpiresAt}
              sensitiveAuthReady={sensitiveAuthReady}
            />
          </AdminResponsiveDataRow>
        </>
      }
    />
  );
}

function AdminAccountTableRow({
  account,
  adminCount,
  currentUserId,
  currentUserRole,
  requestedSensitiveAction,
  sensitiveAuthExpiresAt,
  sensitiveAuthReady,
}: {
  account: AdminAccountEntry;
  adminCount: number;
  currentUserId: string;
  currentUserRole: AdminAccountEntry['role'];
  requestedSensitiveAction: string | null;
  sensitiveAuthExpiresAt: string | null;
  sensitiveAuthReady: boolean;
}) {
  return (
    <TableRow className="border-border">
      <TableCell className="px-6 py-4 text-sm font-medium text-white">
        {account.email ?? 'Adresse non renseignée'}
      </TableCell>
      <TableCell className="px-6 py-4">
        <p className="text-sm font-medium text-white">
          {account.profile.displayName ?? 'Profil sans nom'}
        </p>
      </TableCell>
      <TableCell className="px-6 py-4">
        <AdminAccountRoleBadge role={account.role} />
      </TableCell>
      <TableCell className="px-6 py-4">
        <AdminAccountStatusBadge status={account.status} />
      </TableCell>
      <TableCell className="px-6 py-4">
        <AdminAccountManagementActions
          account={account}
          adminCount={adminCount}
          className="justify-end"
          currentUserId={currentUserId}
          currentUserRole={currentUserRole}
          helperDisplay="tooltip"
          requestedSensitiveAction={requestedSensitiveAction}
          sensitiveAuthExpiresAt={sensitiveAuthExpiresAt}
          sensitiveAuthReady={sensitiveAuthReady}
        />
      </TableCell>
    </TableRow>
  );
}

function AdminAccountManagementActions({
  account,
  adminCount,
  className,
  currentUserId,
  currentUserRole,
  helperDisplay = 'inline',
  requestedSensitiveAction,
  sensitiveAuthExpiresAt,
  sensitiveAuthReady,
}: {
  account: AdminAccountEntry;
  adminCount: number;
  className?: string | undefined;
  currentUserId: string;
  currentUserRole: AdminAccountEntry['role'];
  helperDisplay?: 'inline' | 'tooltip';
  requestedSensitiveAction: string | null;
  sensitiveAuthExpiresAt: string | null;
  sensitiveAuthReady: boolean;
}) {
  const capabilities = getAdminAccountManagementCapabilities({
    account,
    currentUserId,
    currentUserRole,
  });

  return (
    <div className={`flex ${className ?? ''}`}>
      <AdminAccountManagementMenu
        account={account}
        adminCount={adminCount}
        capabilities={capabilities}
        currentUserId={currentUserId}
        currentUserRole={currentUserRole}
        helperDisplay={helperDisplay}
        requestedSensitiveAction={requestedSensitiveAction}
        sensitiveAuthExpiresAt={sensitiveAuthExpiresAt}
        sensitiveAuthReady={sensitiveAuthReady}
      />
    </div>
  );
}

function AdminAccountManagementMenu({
  account,
  adminCount,
  capabilities,
  currentUserId,
  currentUserRole,
  helperDisplay,
  requestedSensitiveAction,
  sensitiveAuthExpiresAt,
  sensitiveAuthReady,
}: {
  account: AdminAccountEntry;
  adminCount: number;
  capabilities: AdminAccountManagementCapabilities;
  currentUserId: string;
  currentUserRole: AdminAccountEntry['role'];
  helperDisplay: 'inline' | 'tooltip';
  requestedSensitiveAction: string | null;
  sensitiveAuthExpiresAt: string | null;
  sensitiveAuthReady: boolean;
}) {
  const roleSensitiveAction = getAdminUserRoleSensitiveAction(account.id);
  const statusSensitiveAction = getAdminUserStatusSensitiveAction(account.id);
  const forceSignOutSensitiveAction = getAdminUserForceSignOutSensitiveAction(
    account.id,
  );
  const hasManagementCapability =
    hasAdminAccountManagementCapability(capabilities);

  return (
    <RowActionsMenu label={`Gérer ${account.email ?? account.id}`}>
      <RowActionsMenuItem
        icon={<Eye aria-hidden="true" />}
        render={<Link href={getAdminAccountRoute(account.id)} />}
      >
        Voir le détail
      </RowActionsMenuItem>
      {hasManagementCapability ? <DropdownMenuSeparator /> : null}
      {capabilities.showsRoleAction ? (
        <AdminUserRoleForm
          adminCount={adminCount}
          currentRole={account.role}
          currentUserId={currentUserId}
          currentUserRole={currentUserRole}
          helperDisplay={helperDisplay}
          sensitiveActionReturnValue={roleSensitiveAction}
          sensitiveAuthExpiresAt={sensitiveAuthExpiresAt}
          sensitiveAuthReady={sensitiveAuthReady}
          shouldAutoOpen={requestedSensitiveAction === roleSensitiveAction}
          triggerMode="menu-item"
          userEmail={account.email}
          userId={account.id}
        />
      ) : null}
      {capabilities.showsRoleAction &&
      (capabilities.canForceSignOut || capabilities.canManageStatus) ? (
        <DropdownMenuSeparator />
      ) : null}
      {capabilities.canForceSignOut ? (
        <AdminUserForceSignOutForm
          sensitiveActionReturnValue={forceSignOutSensitiveAction}
          sensitiveAuthExpiresAt={sensitiveAuthExpiresAt}
          sensitiveAuthReady={sensitiveAuthReady}
          shouldAutoOpen={
            requestedSensitiveAction === forceSignOutSensitiveAction
          }
          userEmail={account.email}
          userId={account.id}
        />
      ) : null}
      {capabilities.canForceSignOut && capabilities.canManageStatus ? (
        <DropdownMenuSeparator />
      ) : null}
      {capabilities.canManageStatus ? (
        <AdminUserStatusForm
          currentRole={account.role}
          currentStatus={account.status}
          currentUserId={currentUserId}
          helperDisplay={helperDisplay}
          sensitiveActionReturnValue={statusSensitiveAction}
          sensitiveAuthExpiresAt={sensitiveAuthExpiresAt}
          sensitiveAuthReady={sensitiveAuthReady}
          shouldAutoOpen={requestedSensitiveAction === statusSensitiveAction}
          triggerMode="menu-item"
          userEmail={account.email}
          userId={account.id}
        />
      ) : null}
    </RowActionsMenu>
  );
}

type AdminAccountManagementCapabilities = {
  canForceSignOut: boolean;
  canManageStatus: boolean;
  showsRoleAction: boolean;
};

function getAdminAccountManagementCapabilities({
  account,
  currentUserId,
  currentUserRole,
}: {
  account: AdminAccountEntry;
  currentUserId: string;
  currentUserRole: AdminAccountEntry['role'];
}): AdminAccountManagementCapabilities {
  const isCurrentUser = account.id === currentUserId;
  const isOwnerTarget = account.role === USER_ROLES.owner;
  const isOwnerViewer = currentUserRole === USER_ROLES.owner;
  const canManageStatus = account.role === USER_ROLES.user;

  return {
    canForceSignOut:
      !isCurrentUser && !isOwnerTarget && (canManageStatus || isOwnerViewer),
    canManageStatus,
    showsRoleAction: isOwnerViewer && !isOwnerTarget && !isCurrentUser,
  };
}

function hasAdminAccountManagementCapability(
  capabilities: AdminAccountManagementCapabilities,
) {
  return (
    capabilities.showsRoleAction ||
    capabilities.canForceSignOut ||
    capabilities.canManageStatus
  );
}

function AdminAccountRoleBadge({ role }: { role: AdminAccountEntry['role'] }) {
  return (
    <Badge variant={role === USER_ROLES.owner ? 'accent' : 'surface'}>
      <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5" />
      {USER_ROLE_LABELS[role]}
    </Badge>
  );
}

function AdminAccountStatusBadge({
  status,
}: {
  status: AdminAccountEntry['status'];
}) {
  return (
    <Badge
      variant={status === USER_STATUSES.banned ? 'danger' : 'surface'}
      className="w-fit"
    >
      {USER_STATUS_LABELS[status]}
    </Badge>
  );
}

function AdminAccountsPagination({
  currentPage,
  pageParam,
  pageCount,
  searchQuery,
  searchQueryParam,
  preservedSearchQuery,
  preservedSearchQueryParam,
}: {
  currentPage: number;
  pageParam: string;
  pageCount: number;
  searchQuery: string;
  searchQueryParam: string;
  preservedSearchQuery: string;
  preservedSearchQueryParam: string;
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
            href={getAdminAccountsPageHref({
              page: currentPage - 1,
              pageParam,
              searchQuery,
              searchQueryParam,
              preservedSearchQuery,
              preservedSearchQueryParam,
            })}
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
                href={getAdminAccountsPageHref({
                  page: paginationPage,
                  pageParam,
                  searchQuery,
                  searchQueryParam,
                  preservedSearchQuery,
                  preservedSearchQueryParam,
                })}
                text={String(paginationPage)}
              />
            </PaginationItem>
          ),
        )}
        <PaginationItem>
          <AdminAccountsPaginationLink
            ariaLabel="Page suivante"
            disabled={currentPage >= pageCount}
            href={getAdminAccountsPageHref({
              page: currentPage + 1,
              pageParam,
              searchQuery,
              searchQueryParam,
              preservedSearchQuery,
              preservedSearchQueryParam,
            })}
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

function getAdminAccountsPageHref({
  page,
  pageParam,
  searchQuery,
  searchQueryParam,
  preservedSearchQuery,
  preservedSearchQueryParam,
}: {
  page: number;
  pageParam: string;
  searchQuery: string;
  searchQueryParam: string;
  preservedSearchQuery: string;
  preservedSearchQueryParam: string;
}) {
  const params = new URLSearchParams();

  if (searchQuery) {
    params.set(searchQueryParam, searchQuery);
  }

  if (preservedSearchQuery) {
    params.set(preservedSearchQueryParam, preservedSearchQuery);
  }

  if (page > 1) {
    params.set(pageParam, String(page));
  }

  const queryString = params.toString();

  return queryString
    ? `${APP_ROUTES.adminAccounts}?${queryString}`
    : APP_ROUTES.adminAccounts;
}

function normalizeAdminUsersSearchQuery(value: string | string[] | undefined) {
  const rawValue = normalizeSearchParamValue(value) ?? '';

  return rawValue.trim();
}

function normalizeSearchParamValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? (value[0] ?? null) : (value ?? null);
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
