import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import type React from 'react';

const requireAuthenticatedAdminAppUserMock = jest.fn<() => Promise<unknown>>();
const requireCurrentProfileMock = jest.fn<() => Promise<{ userId: string }>>();
const listAdminAccountPageMock =
  jest.fn<(input: unknown) => Promise<unknown>>();
const findSensitiveAuthReadinessByUserIdMock =
  jest.fn<
    (input: {
      purpose: string;
      userId: string;
    }) => Promise<{ expiresAt: Date; verifiedAt: Date } | null>
  >();

jest.mock('@/components/app/app-page', () => ({
  AppPage: ({ children }: { children: React.ReactNode }) => (
    <main>{children}</main>
  ),
}));

jest.mock('@/components/app/app-shell', () => ({
  AppShell: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

jest.mock('@/components/admin/admin-page-header', () => ({
  AdminPageHeader: ({
    description,
    title,
  }: {
    description: string;
    title: string;
  }) => (
    <header>
      <h1>{title}</h1>
      <p>{description}</p>
    </header>
  ),
}));

jest.mock('@/components/admin/admin-responsive-list', () => ({
  AdminResponsiveDataRow: ({
    children,
    label,
  }: {
    children: React.ReactNode;
    label: string;
  }) => (
    <div>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  ),
  AdminResponsiveList: ({ children }: { children: React.ReactNode }) => (
    <ul>{children}</ul>
  ),
  AdminResponsiveListItem: ({
    details,
    summary,
  }: {
    details: React.ReactNode;
    summary: React.ReactNode;
  }) => (
    <li>
      {summary}
      {details}
    </li>
  ),
}));

jest.mock('@/components/admin/admin-table-card', () => ({
  AdminTableCard: ({
    actions,
    children,
    title,
  }: {
    actions: React.ReactNode;
    children: React.ReactNode;
    title: string;
  }) => (
    <section>
      <h2>{title}</h2>
      {actions}
      {children}
    </section>
  ),
}));

jest.mock('@/lib/auth/app-shell-runtime', () => ({
  requireAuthenticatedAdminAppUser: requireAuthenticatedAdminAppUserMock,
}));

jest.mock('@/lib/auth/profile-runtime', () => ({
  requireCurrentProfile: requireCurrentProfileMock,
}));

jest.mock('@/lib/auth/accounts-admin-repository', () => ({
  listAdminAccountPage: listAdminAccountPageMock,
}));

jest.mock('@/lib/auth/sensitive-auth-store', () => ({
  findSensitiveAuthReadinessByUserId: findSensitiveAuthReadinessByUserIdMock,
  SENSITIVE_AUTH_PURPOSES: {
    accountDeletion: 'account-deletion',
    adminUserManagement: 'admin-user-management',
  },
}));

jest.mock('./admin-user-role-form', () => ({
  AdminUserRoleForm: ({ userId }: { userId: string }) => (
    <form aria-label={`Gestion ${userId}`}>
      <button type="submit">Modifier le rôle</button>
    </form>
  ),
}));

jest.mock('./admin-user-status-form', () => ({
  AdminUserStatusForm: ({ userId }: { userId: string }) => (
    <form aria-label={`Statut ${userId}`}>
      <button type="submit">Modifier le statut</button>
    </form>
  ),
}));

jest.mock('./admin-user-force-sign-out-form', () => ({
  AdminUserForceSignOutForm: ({ userId }: { userId: string }) => (
    <form aria-label={`Déconnexion ${userId}`}>
      <button type="submit">Déconnecter</button>
    </form>
  ),
}));

jest.mock('./actions', () => ({
  requestAdminUserManagementReauthAction: jest.fn(),
}));

jest.mock('./admin-users-search-form', () => ({
  AdminUsersSearchForm: ({
    queryParam,
    searchQuery,
  }: {
    queryParam: string;
    searchQuery: string;
  }) => (
    <form aria-label={`Recherche ${queryParam}`}>
      <input defaultValue={searchQuery} />
    </form>
  ),
}));

describe('AdminAccountsPage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    requireAuthenticatedAdminAppUserMock.mockResolvedValue({
      email: 'admin@example.com',
    });
    requireCurrentProfileMock.mockResolvedValue({ userId: 'admin-user' });
    findSensitiveAuthReadinessByUserIdMock.mockResolvedValue({
      expiresAt: new Date(Date.now() + 300_000),
      verifiedAt: new Date(),
    });
    listAdminAccountPageMock.mockImplementation(async (input) => {
      const role = (input as { role: string }).role;

      return {
        adminCount: 1,
        currentPage: (input as { currentPage: number }).currentPage,
        items:
          role === 'ADMIN'
            ? [createAccount('admin-user', 'admin@example.com', 'OWNER')]
            : [createAccount('account-1', 'owner@example.com', 'USER')],
        pageCount: 2,
        totalCount: role === 'ADMIN' ? 1 : 20,
      };
    });
  });

  it('loads admin accounts through server-side pagination', async () => {
    const { default: AdminAccountsPage } = await import('./page');

    render(
      await AdminAccountsPage({
        searchParams: Promise.resolve({ adminPage: '2', adminQ: 'owner' }),
      }),
    );

    expect(listAdminAccountPageMock).toHaveBeenNthCalledWith(1, {
      currentPage: 2,
      pageSize: 20,
      query: 'owner',
      role: 'ADMIN',
    });
    expect(listAdminAccountPageMock).toHaveBeenNthCalledWith(2, {
      currentPage: 1,
      pageSize: 20,
      query: '',
      role: 'USER',
    });
    expect(
      screen.getByRole('heading', { name: 'Administrateurs' }),
    ).toBeVisible();
    expect(
      screen.getByRole('heading', { level: 2, name: 'Utilisateurs' }),
    ).toBeVisible();
    expect(screen.getByText('1 admin')).toBeVisible();
    expect(screen.getByText('20 utilisateurs')).toBeVisible();
    expect(screen.getAllByText('Propriétaire')[0]).toBeVisible();
    expect(
      screen.getAllByRole('button', { name: 'Gérer owner@example.com' })[0],
    ).toBeVisible();
  });

  it('renders server pagination links for additional pages', async () => {
    const { default: AdminAccountsPage } = await import('./page');

    render(
      await AdminAccountsPage({
        searchParams: Promise.resolve({}),
      }),
    );

    const pageLinks = screen.getAllByRole('link', { name: 'Page 2' });

    expect(pageLinks[0]).toHaveAttribute('href', '/admin/accounts?adminPage=2');
    expect(pageLinks[1]).toHaveAttribute('href', '/admin/accounts?userPage=2');
  });
});

function createAccount(id: string, email: string, role: string) {
  return {
    email,
    id,
    name: 'Owner',
    profile: {
      displayName: 'Owner Profile',
      id: 'profile-1',
      taxCapitalLossCarryforwardAmount: null,
      taxCapitalLossCarryforwardTaxYear: null,
      taxCapitalLossCarryforwards: [],
      taxHouseholdStatus: null,
      taxMarginalIncomeRate: null,
    },
    role,
    status: 'ACTIVE',
  };
}
