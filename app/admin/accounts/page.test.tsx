import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import type React from 'react';

const requireAuthenticatedAdminAppUserMock = jest.fn<() => Promise<unknown>>();
const listAdminAccountPageMock =
  jest.fn<(input: unknown) => Promise<unknown>>();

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

jest.mock('@/lib/auth/accounts-admin-repository', () => ({
  ACCOUNT_ACCESS_STATES: {
    allowlisted: 'allowlisted',
    bootstrap: 'bootstrap',
    removed: 'removed',
  },
  listAdminAccountPage: listAdminAccountPageMock,
}));

describe('AdminAccountsPage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    requireAuthenticatedAdminAppUserMock.mockResolvedValue({
      email: 'admin@example.com',
    });
    listAdminAccountPageMock.mockResolvedValue({
      currentPage: 1,
      items: [createAccount('account-1', 'owner@example.com')],
      pageCount: 2,
      totalCount: 21,
    });
  });

  it('loads admin accounts through server-side pagination', async () => {
    const { default: AdminAccountsPage } = await import('./page');

    render(
      await AdminAccountsPage({
        searchParams: Promise.resolve({ page: '2' }),
      }),
    );

    expect(listAdminAccountPageMock).toHaveBeenCalledWith({
      currentPage: 2,
      pageSize: 20,
    });
    expect(screen.getByText('21 comptes')).toBeVisible();
  });

  it('renders server pagination links for additional pages', async () => {
    const { default: AdminAccountsPage } = await import('./page');

    render(
      await AdminAccountsPage({
        searchParams: Promise.resolve({}),
      }),
    );

    expect(screen.getByRole('link', { name: 'Page 2' })).toHaveAttribute(
      'href',
      '/admin/accounts?page=2',
    );
  });
});

function createAccount(id: string, email: string) {
  return {
    accessState: 'allowlisted',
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
    role: 'USER',
  };
}
