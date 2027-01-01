import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import type React from 'react';

const requireAuthenticatedAdminAppUserMock = jest.fn<() => Promise<unknown>>();
const requireCurrentProfileMock = jest.fn<() => Promise<unknown>>();
const listAdminWithdrawalsMock =
  jest.fn<(input: unknown) => Promise<unknown>>();
jest.mock('@/lib/billing/admin-withdrawal-repository', () => ({
  listAdminWithdrawals: listAdminWithdrawalsMock,
}));
const findAdminAccountDetailByIdMock =
  jest.fn<(userId: string) => Promise<unknown>>();
const findSensitiveAuthReadinessByUserIdMock =
  jest.fn<
    (input: {
      purpose: string;
      userId: string;
    }) => Promise<{ expiresAt: Date; verifiedAt: Date } | null>
  >();
const notFoundMock = jest.fn<() => never>();

jest.mock('next/navigation', () => ({
  notFound: notFoundMock,
}));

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
    actions,
    description,
    title,
  }: {
    actions: React.ReactNode;
    description: string;
    title: string;
  }) => (
    <header>
      <h1>{title}</h1>
      <p>{description}</p>
      {actions}
    </header>
  ),
}));

jest.mock('@/components/admin/admin-table-card', () => ({
  AdminTableCard: ({
    actions,
    children,
    description,
    title,
  }: {
    actions?: React.ReactNode;
    children: React.ReactNode;
    description: string;
    title: string;
  }) => (
    <section>
      <h2>{title}</h2>
      <p>{description}</p>
      {actions}
      {children}
    </section>
  ),
}));

jest.mock('@/components/ui/scroll-area', () => ({
  ScrollArea: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  ScrollBar: () => <div data-testid="scrollbar" />,
}));

jest.mock('@/lib/auth/app-shell-runtime', () => ({
  requireAuthenticatedAdminAppUser: requireAuthenticatedAdminAppUserMock,
}));

jest.mock('@/lib/auth/profile-runtime', () => ({
  requireCurrentProfile: requireCurrentProfileMock,
}));

jest.mock('@/lib/auth/sensitive-auth-store', () => ({
  findSensitiveAuthReadinessByUserId: findSensitiveAuthReadinessByUserIdMock,
  SENSITIVE_AUTH_PURPOSES: {
    accountDeletion: 'account-deletion',
    adminUserManagement: 'admin-user-management',
  },
}));

jest.mock('@/lib/auth/accounts-admin-repository', () => ({
  findAdminAccountDetailById: findAdminAccountDetailByIdMock,
}));

jest.mock('../admin-user-role-form', () => ({
  AdminUserRoleForm: ({ userId }: { userId: string }) => (
    <button type="button">Modifier le rôle {userId}</button>
  ),
}));

jest.mock('../admin-user-status-form', () => ({
  AdminUserStatusForm: ({ userId }: { userId: string }) => (
    <button type="button">Modifier le statut {userId}</button>
  ),
}));

jest.mock('../admin-user-force-sign-out-form', () => ({
  AdminUserForceSignOutForm: ({ userId }: { userId: string }) => (
    <button type="button">Déconnecter {userId}</button>
  ),
}));

jest.mock('../admin-user-delete-form', () => ({
  AdminUserDeleteForm: ({ userId }: { userId: string }) => (
    <button type="button">Supprimer le compte {userId}</button>
  ),
}));

jest.mock('../admin-free-subscription-form', () => ({
  AdminFreeSubscriptionForm: ({ userId }: { userId: string }) => (
    <button type="button">Offrir un abonnement {userId}</button>
  ),
}));

jest.mock('../admin-temporary-trial-form', () => ({
  AdminTemporaryTrialForm: ({ userId }: { userId: string }) => (
    <button type="button">Offrir un essai {userId}</button>
  ),
}));

jest.mock('../admin-account-recovery-form', () => ({
  AdminAccountRecoveryForm: ({ sourceUserId }: { sourceUserId: string }) => (
    <button type="button">Récupérer l’accès {sourceUserId}</button>
  ),
}));

jest.mock('./admin-copy-identifier-button', () => ({
  AdminCopyIdentifierButton: ({
    label,
    value,
  }: {
    label: string;
    value: string;
  }) => (
    <button type="button">
      Copier {label} {value}
    </button>
  ),
}));

jest.mock('../admin-user-export-button', () => ({
  AdminUserExportButton: ({
    buttonLabel = 'Exporter les données',
    exportHref,
  }: {
    buttonLabel?: string;
    exportHref: string;
  }) => <a href={exportHref}>{buttonLabel}</a>,
}));

describe('AdminAccountDetailPage', () => {
  beforeEach(() => {
    process.env.PATRIVIZ_LEGACY_BILLING_ENABLED = 'true';
    jest.clearAllMocks();
    listAdminWithdrawalsMock.mockResolvedValue({ items: [], nextCursor: null });
    notFoundMock.mockImplementation(() => {
      throw new Error('NEXT_NOT_FOUND');
    });
    requireAuthenticatedAdminAppUserMock.mockResolvedValue({
      email: 'admin@example.com',
      role: 'OWNER',
    });
    requireCurrentProfileMock.mockResolvedValue({
      profile: { id: 'admin-profile' },
      userId: 'admin-user',
    });
    findSensitiveAuthReadinessByUserIdMock.mockResolvedValue({
      expiresAt: new Date(Date.now() + 300_000),
      verifiedAt: new Date(),
    });
    findAdminAccountDetailByIdMock.mockResolvedValue({
      adminCount: 1,
      adminBillingOperations: [
        {
          action: 'BAN',
          adminUserId: 'admin-user',
          completedAt: new Date('2026-01-07T10:00:00.000Z'),
          createdAt: new Date('2026-01-07T09:00:00.000Z'),
          errorCode: null,
          errorMessage: null,
          failedAt: null,
          id: 'operation-1',
          idempotencyKey: 'admin-billing-operation:operation-1',
          internalNote: 'Signalement support confirmé.',
          reason: 'TERMS_VIOLATION',
          refundAmountCents: 250,
          refundCurrency: 'eur',
          refundPolicy: 'PRORATED_REFUND',
          status: 'COMPLETED',
          stripeCustomerId: 'cus_123',
          stripePaymentIntentId: null,
          stripeRefundId: 're_123',
          stripeSubscriptionId: 'sub_123',
          targetProfileId: 'profile-1',
          targetUserId: 'user-1',
          updatedAt: new Date('2026-01-07T10:00:00.000Z'),
        },
      ],
      authProviders: [{ provider: 'google', type: 'oauth' }],
      billingSubscription: {
        cancelAtPeriodEnd: false,
        currentPeriodEnd: null,
        lastStripeSyncAt: new Date('2026-01-06T10:00:00.000Z'),
        plan: 'PRO',
        priceId: null,
        stripeCustomerId: 'cus_123',
        stripeSubscriptionId: 'sub_123',
        subscriptionStatus: 'ACTIVE',
      },
      counts: {
        portfolioAccounts: 2,
        portfolioImportBatches: 5,
        portfolioPositions: 3,
        portfolioTaxImportBatches: 6,
        portfolioTaxLots: 7,
        portfolioTransactions: 4,
        portfolioValuations: 8,
        sessions: 1,
      },
      email: 'owner@example.com',
      id: 'user-1',
      latestPortfolioActivityAt: new Date('2026-01-04T10:00:00.000Z'),
      latestSessionExpiresAt: new Date('2026-01-05T10:00:00.000Z'),
      legalAcceptances: [],
      name: 'Owner',
      portfolioAccounts: [
        {
          id: 'portfolio-account-1',
          isArchived: false,
          kind: 'CTO',
          name: 'Compte titres',
        },
        {
          id: 'portfolio-account-2',
          isArchived: true,
          kind: 'PEA',
          name: 'Ancien PEA',
        },
      ],
      profile: {
        displayName: 'Owner Profile',
        id: 'profile-1',
        taxCapitalLossCarryforwardAmount: null,
        taxCapitalLossCarryforwardTaxYear: null,
        taxCapitalLossCarryforwards: [],
        taxHouseholdStatus: null,
        taxMarginalIncomeRate: null,
      },
      profileCreatedAt: new Date('2026-01-02T10:00:00.000Z'),
      role: 'USER',
      status: 'ACTIVE',
    });
  });

  it('hides paid recovery even when the private account has a Stripe history', async () => {
    delete process.env.PATRIVIZ_LEGACY_BILLING_ENABLED;
    const { default: Page } = await import('./page');
    render(await Page({ params: Promise.resolve({ userId: 'user-1' }) }));
    expect(
      screen.queryByRole('button', { name: /R.cup.rer .+ user-1/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Offrir un abonnement/ }),
    ).not.toBeInTheDocument();
  });

  it('loads only this user and profile withdrawal history and links the complete history', async () => {
    const { default: Page } = await import('./page');
    render(await Page({ params: Promise.resolve({ userId: 'user-1' }) }));
    expect(listAdminWithdrawalsMock).toHaveBeenCalledWith({
      userId: 'user-1',
      profileId: 'profile-1',
      limit: 5,
    });
    expect(
      screen.getByRole('heading', { name: 'Rétractations' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', {
        name: 'Voir tout l’historique des rétractations',
      }),
    ).toHaveAttribute(
      'href',
      '/admin/withdrawals?userId=user-1&profileId=profile-1',
    );
  });

  it('does not load withdrawal history when admin access is denied', async () => {
    requireAuthenticatedAdminAppUserMock.mockRejectedValueOnce(
      new Error('FORBIDDEN'),
    );
    const { default: Page } = await import('./page');
    await expect(
      Page({ params: Promise.resolve({ userId: 'user-1' }) }),
    ).rejects.toThrow('FORBIDDEN');
    expect(listAdminWithdrawalsMock).not.toHaveBeenCalled();
  });

  it('renders non-financial account details for admins', async () => {
    const { default: AdminAccountDetailPage } = await import('./page');

    render(
      await AdminAccountDetailPage({
        params: Promise.resolve({ userId: 'user-1' }),
      }),
    );

    expect(findAdminAccountDetailByIdMock).toHaveBeenCalledWith('user-1');
    expect(
      screen.getByRole('heading', { name: 'owner@example.com' }),
    ).toBeVisible();
    expect(screen.getByText('Owner Profile')).toBeVisible();
    expect(screen.getByText('ID utilisateur')).toBeVisible();
    expect(screen.getAllByText('user-1').length).toBeGreaterThan(0);
    expect(
      screen.getByRole('button', { name: 'Copier ID utilisateur user-1' }),
    ).toBeVisible();
    expect(screen.getByText('ID profil')).toBeVisible();
    expect(screen.getAllByText('profile-1').length).toBeGreaterThan(0);
    expect(
      screen.getByRole('button', { name: 'Copier ID profil profile-1' }),
    ).toBeVisible();
    expect(screen.getByText('google (oauth)')).toBeVisible();
    expect(screen.getByText('Abonnement')).toBeVisible();
    expect(screen.getByText('Customer Stripe')).toBeVisible();
    expect(screen.getByText('cus_123')).toBeVisible();
    expect(screen.getByText('Opérations administrateur')).toBeVisible();
    expect(screen.getByText('Suspension admin')).toBeVisible();
    expect(screen.getByText('Violation des CGU')).toBeVisible();
    expect(screen.getByText(/2,50/u)).toBeVisible();
    expect(screen.getByText('Signalement support confirmé.')).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Offrir un abonnement user-1' }),
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Récupérer l’accès user-1' }),
    ).toBeVisible();
    expect(screen.getByText('Comptes suivis')).toBeVisible();
    expect(screen.getByText('Historique fiscal')).toBeVisible();
    expect(
      screen.getByText(/Cette page ne montre pas les montants/u),
    ).toBeVisible();
    expect(
      screen.getByRole('heading', { name: 'Comptes portfolio' }),
    ).toBeVisible();
    expect(
      screen.getByRole('list', { name: 'Comptes portfolio' }),
    ).toBeVisible();
    expect(screen.getByText('Compte titres')).toBeVisible();
    expect(screen.getByText('portfolio-account-1')).toBeVisible();
    expect(screen.getByText('Ancien PEA')).toBeVisible();
    expect(screen.getByText('portfolio-account-2')).toBeVisible();
    expect(
      screen.getByRole('link', { name: /Exporter les données/u }),
    ).toHaveAttribute('href', '/admin/accounts/user-1/export');
    expect(
      screen.getByRole('button', { name: 'Modifier le rôle user-1' }),
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Modifier le statut user-1' }),
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Déconnecter user-1' }),
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Supprimer le compte user-1' }),
    ).toBeVisible();
    expect(
      screen.getByRole('link', { name: /Retour aux utilisateurs/u }),
    ).toHaveAttribute('href', '/admin/accounts');
  });

  it('returns not found for unknown users', async () => {
    findAdminAccountDetailByIdMock.mockResolvedValue(null);
    const { default: AdminAccountDetailPage } = await import('./page');

    await expect(
      AdminAccountDetailPage({
        params: Promise.resolve({ userId: 'missing-user' }),
      }),
    ).rejects.toThrow('NEXT_NOT_FOUND');
  });
});
