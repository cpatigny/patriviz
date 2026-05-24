import type { Metadata } from 'next';

import { AdminPageHeader } from '@/components/admin/admin-page-header';
import { AppPage } from '@/components/app/app-page';
import { AppShell } from '@/components/app/app-shell';
import { requireAuthenticatedAdminAppUser } from '@/lib/auth/app-shell-runtime';
import { listAdminAccountPage } from '@/lib/auth/accounts-admin-repository';
import { requireCurrentProfile } from '@/lib/auth/profile-runtime';
import {
  findSensitiveAuthReadinessByUserId,
  SENSITIVE_AUTH_PURPOSES,
} from '@/lib/auth/sensitive-auth-store';
import { USER_ROLES } from '@/lib/constants/auth';
import { normalizeSensitiveActionReturnValue } from '@/lib/constants/sensitive-actions';

import { AdminAccountsRoleCard } from './admin-accounts-role-card';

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

function normalizeAdminAccountsPage(value: string | string[] | undefined) {
  const parsedPage = Number.parseInt(
    Array.isArray(value) ? (value[0] ?? '1') : (value ?? '1'),
    10,
  );

  return Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
}

function normalizeAdminUsersSearchQuery(value: string | string[] | undefined) {
  const rawValue = normalizeSearchParamValue(value) ?? '';

  return rawValue.trim();
}

function normalizeSearchParamValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? (value[0] ?? null) : (value ?? null);
}
