import { render, screen } from '@testing-library/react';

const mockGetAuthenticatedAppUser = jest.fn();
const mockRequireCurrentProfile = jest.fn();
const mockGetProfileBillingUsage = jest.fn();
const mockRefreshBillingSubscriptionFromStripeForProfile = jest.fn();

jest.mock('@/components/app/app-shell', () => ({
  AppShell: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

jest.mock('@/components/app/app-page', () => ({
  AppPage: ({ children }: { children: React.ReactNode }) => (
    <main>{children}</main>
  ),
}));

jest.mock('@/lib/auth/app-shell-runtime', () => ({
  getAuthenticatedAppUser: mockGetAuthenticatedAppUser,
}));

jest.mock('@/lib/auth/profile-runtime', () => ({
  requireCurrentProfile: mockRequireCurrentProfile,
}));

jest.mock('@/lib/billing/billing-usage', () => ({
  getProfileBillingUsage: mockGetProfileBillingUsage,
}));

jest.mock('@/lib/billing/subscription-refresh', () => ({
  refreshBillingSubscriptionFromStripeForProfile:
    mockRefreshBillingSubscriptionFromStripeForProfile,
}));

jest.mock('./billing-plan-cards', () => ({
  BillingPlanCards: ({
    currentPlan,
    hasPaidAccess,
    hasStripeCustomer,
  }: {
    currentPlan: string;
    hasPaidAccess: boolean;
    hasStripeCustomer: boolean;
  }) => (
    <div>
      Plans disponibles {currentPlan} {hasStripeCustomer ? 'customer' : 'new'}
      {hasPaidAccess ? ' paid' : ' free'}
    </div>
  ),
}));

jest.mock('./billing-cancellation-banner', () => ({
  BillingCancellationBanner: ({
    expiresOnLabel,
    planLabel,
  }: {
    expiresOnLabel: string;
    planLabel: string;
  }) => (
    <div>
      Annulation programmée {planLabel} {expiresOnLabel}
    </div>
  ),
}));

describe('billing settings page', () => {
  beforeEach(() => {
    mockGetAuthenticatedAppUser.mockResolvedValue({
      email: 'owner@example.com',
      name: 'Owner',
      role: 'USER',
    });
    mockRequireCurrentProfile.mockResolvedValue({
      profile: { id: 'profile-1' },
      userId: 'user-1',
    });
    mockRefreshBillingSubscriptionFromStripeForProfile.mockResolvedValue({
      refreshed: false,
      scheduledPlanChange: null,
    });
  });

  it('renders the free plan state', async () => {
    mockGetProfileBillingUsage.mockResolvedValue(
      createBillingUsage({
        usage: { portfolioAccountCount: 0, valuationCount: 9 },
      }),
    );
    const { default: BillingSettingsPage } = await import('./page');

    render(await BillingSettingsPage());

    expect(
      mockRefreshBillingSubscriptionFromStripeForProfile,
    ).toHaveBeenCalledWith('profile-1');
    expect(screen.getByRole('heading', { name: 'Abonnement' })).toBeTruthy();
    expect(screen.getAllByText('Gratuit')[0]).toBeTruthy();
    expect(screen.getByText('0 €')).toBeTruthy();
    expect(screen.getByText('0 / 1')).toBeTruthy();
    expect(screen.getByText('9 / 10')).toBeTruthy();
    expect(screen.getByText('0 / 10')).toBeTruthy();
    expect(screen.getByText('0 / 50')).toBeTruthy();
    expect(screen.getByText('0 / 100')).toBeTruthy();
    expect(screen.getByText('Utilisation du plan')).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: 'Gérer mon abonnement' }),
    ).toBeNull();
    expect(
      screen.getByText('Vous approchez de la limite de votre plan.'),
    ).toBeTruthy();
    expect(
      screen
        .getByRole('progressbar', { name: 'Valorisations' })
        .getAttribute('aria-valuenow'),
    ).toBe('9');
  });

  it('renders unlimited usage for the pro plan', async () => {
    mockGetProfileBillingUsage.mockResolvedValue(
      createBillingUsage({
        subscription: {
          cancelAtPeriodEnd: false,
          currentPeriodEnd: null,
          plan: 'PRO',
          stripeCustomerId: 'cus_123',
          subscriptionStatus: 'ACTIVE',
        },
        usage: {
          portfolioAccountCount: 12,
          portfolioPositionCount: 120,
          portfolioTransactionCount: 400,
          taxHistoryEntryCount: 240,
          valuationCount: 850,
        },
      }),
    );
    const { default: BillingSettingsPage } = await import('./page');

    render(await BillingSettingsPage());

    expect(screen.getAllByText('12 / illimité').length).toBeGreaterThan(0);
    expect(screen.getAllByText('850 / illimité').length).toBeGreaterThan(0);
    expect(screen.getAllByText('120 / illimité').length).toBeGreaterThan(0);
    expect(
      screen.getByRole('button', { name: 'Gérer mon abonnement' }),
    ).toBeTruthy();
    expect(screen.queryByRole('progressbar')).toBeNull();
  });

  it('renders past due and cancel-at-period-end states', async () => {
    mockGetProfileBillingUsage.mockResolvedValue(
      createBillingUsage({
        subscription: {
          cancelAtPeriodEnd: false,
          currentPeriodEnd: null,
          plan: 'PRO',
          stripeCustomerId: 'cus_123',
          subscriptionStatus: 'PAST_DUE',
        },
      }),
    );
    const { default: BillingSettingsPage } = await import('./page');

    const { rerender } = render(await BillingSettingsPage());

    expect(screen.getByText('Paiement en retard')).toBeTruthy();

    mockGetProfileBillingUsage.mockResolvedValue(
      createBillingUsage({
        subscription: {
          cancelAtPeriodEnd: true,
          currentPeriodEnd: new Date('2026-08-15T00:00:00.000Z'),
          plan: 'PRO',
          stripeCustomerId: 'cus_123',
          subscriptionStatus: 'ACTIVE',
        },
      }),
    );

    rerender(await BillingSettingsPage());

    expect(screen.getByText('Annulé à échéance')).toBeTruthy();
    expect(
      screen.getByText('Annulation programmée Pro 15/08/2026'),
    ).toBeTruthy();
  });

  it('renders the cancellation banner after the Stripe refresh updates local billing state', async () => {
    mockRefreshBillingSubscriptionFromStripeForProfile.mockImplementation(
      async () => {
        mockGetProfileBillingUsage.mockResolvedValue(
          createBillingUsage({
            subscription: {
              cancelAtPeriodEnd: true,
              currentPeriodEnd: new Date('2026-06-30T00:00:00.000Z'),
              plan: 'PRO',
              stripeCustomerId: 'cus_123',
              subscriptionStatus: 'ACTIVE',
            },
          }),
        );

        return {
          refreshed: true,
          scheduledPlanChange: null,
        };
      },
    );
    mockGetProfileBillingUsage.mockResolvedValue(
      createBillingUsage({
        subscription: {
          cancelAtPeriodEnd: false,
          currentPeriodEnd: new Date('2026-06-30T00:00:00.000Z'),
          plan: 'PRO',
          stripeCustomerId: 'cus_123',
          subscriptionStatus: 'ACTIVE',
        },
      }),
    );
    const { default: BillingSettingsPage } = await import('./page');

    render(await BillingSettingsPage());

    expect(
      mockRefreshBillingSubscriptionFromStripeForProfile,
    ).toHaveBeenCalledWith('profile-1');
    expect(
      screen.getByText('Annulation programmée Pro 30/06/2026'),
    ).toBeTruthy();
  });

  it('renders a scheduled downgrade banner returned by Stripe refresh', async () => {
    mockRefreshBillingSubscriptionFromStripeForProfile.mockResolvedValue({
      refreshed: true,
      scheduledPlanChange: {
        currentPlan: 'PRO',
        effectiveAt: new Date('2026-06-30T00:00:00.000Z'),
        targetPlan: 'ESSENTIAL',
      },
    });
    mockGetProfileBillingUsage.mockResolvedValue(
      createBillingUsage({
        subscription: {
          cancelAtPeriodEnd: false,
          currentPeriodEnd: new Date('2026-06-30T00:00:00.000Z'),
          plan: 'PRO',
          stripeCustomerId: 'cus_123',
          subscriptionStatus: 'ACTIVE',
        },
      }),
    );
    const { default: BillingSettingsPage } = await import('./page');

    render(await BillingSettingsPage());

    expect(screen.getByText('Changement de plan programmé')).toBeTruthy();
    expect(
      screen.getByText(
        'Votre plan Pro reste actif jusqu’au 30/06/2026. Le plan Essentiel prendra effet à cette date.',
      ),
    ).toBeTruthy();
  });

  it('passes the active plan to the plan comparison section', async () => {
    mockGetProfileBillingUsage.mockResolvedValue(
      createBillingUsage({
        subscription: {
          cancelAtPeriodEnd: false,
          currentPeriodEnd: null,
          plan: 'PRO',
          stripeCustomerId: 'cus_123',
          subscriptionStatus: 'ACTIVE',
        },
      }),
    );
    const { default: BillingSettingsPage } = await import('./page');

    render(await BillingSettingsPage());

    expect(
      screen.getByText('Plans disponibles PRO customer paid'),
    ).toBeTruthy();
  });

  it('confirms checkout success with the active paid plan and real quotas', async () => {
    mockGetProfileBillingUsage.mockResolvedValue(
      createBillingUsage({
        subscription: {
          cancelAtPeriodEnd: false,
          currentPeriodEnd: null,
          plan: 'ESSENTIAL',
          stripeCustomerId: 'cus_123',
          subscriptionStatus: 'ACTIVE',
        },
      }),
    );
    const { default: BillingSettingsPage } = await import('./page');

    render(
      await BillingSettingsPage({
        searchParams: Promise.resolve({ checkout: 'success' }),
      }),
    );

    expect(screen.getByText('Abonnement activé')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toContain(
      'Vous êtes maintenant sur le plan Essentiel : 5 comptes suivis, 500 valorisations, supports illimités, opérations illimitées, données fiscales manuelles illimitées, imports CSV portefeuille et fiscaux inclus.',
    );
    expect(screen.queryByText(/compte portefeuille/i)).toBeNull();
  });

  it('shows pending activation when checkout returns before the Stripe webhook', async () => {
    mockGetProfileBillingUsage.mockResolvedValue(createBillingUsage());
    const { default: BillingSettingsPage } = await import('./page');

    render(
      await BillingSettingsPage({
        searchParams: Promise.resolve({ checkout: 'success' }),
      }),
    );

    expect(screen.getByText('Paiement confirmé')).toBeTruthy();
    expect(
      screen.getByText(
        'Votre abonnement est en cours d’activation. Le plan actif apparaîtra ici dès réception de la confirmation Stripe.',
      ),
    ).toBeTruthy();
    expect(screen.queryByText('Abonnement activé')).toBeNull();
  });

  it('shows a cancelled payment notice after returning from Stripe cancellation', async () => {
    mockGetProfileBillingUsage.mockResolvedValue(createBillingUsage());
    const { default: BillingSettingsPage } = await import('./page');

    render(
      await BillingSettingsPage({
        searchParams: Promise.resolve({ checkout: 'cancelled' }),
      }),
    );

    expect(screen.getByText('Paiement annulé')).toBeTruthy();
    expect(
      screen.getByText(
        'Aucun abonnement n’a été activé. Vous pouvez réessayer quand vous voulez.',
      ),
    ).toBeTruthy();
    expect(screen.queryByText('Abonnement activé')).toBeNull();
  });
});

function createBillingUsage(
  input: {
    subscription?: Partial<{
      cancelAtPeriodEnd: boolean;
      currentPeriodEnd: Date | null;
      plan: string;
      stripeCustomerId: string | null;
      subscriptionStatus: string;
    }>;
    usage?: Partial<{
      portfolioAccountCount: number;
      portfolioPositionCount: number;
      portfolioTransactionCount: number;
      taxHistoryEntryCount: number;
      valuationCount: number;
    }>;
  } = {},
) {
  const subscription = input.subscription
    ? {
        cancelAtPeriodEnd: false,
        currentPeriodEnd: null,
        plan: 'FREE',
        stripeCustomerId: null,
        subscriptionStatus: 'NONE',
        ...input.subscription,
      }
    : null;
  const plan = subscription?.plan ?? 'FREE';

  return {
    entitlements: {
      accessPlan: plan,
      hasPaidAccess: plan === 'ESSENTIAL' || plan === 'PRO',
      portfolioAccountLimit: getTestPortfolioAccountLimit(plan),
      positionLimit: getTestFreeOnlyLimit(plan, 10),
      taxHistoryEntryLimit: getTestFreeOnlyLimit(plan, 100),
      transactionLimit: getTestFreeOnlyLimit(plan, 50),
      valuationLimit: getTestValuationLimit(plan),
    },
    subscription,
    usage: {
      portfolioAccountCount: 0,
      portfolioPositionCount: 0,
      portfolioTransactionCount: 0,
      taxHistoryEntryCount: 0,
      valuationCount: 0,
      ...input.usage,
    },
  };
}

function getTestPortfolioAccountLimit(plan: string) {
  if (plan === 'PRO') {
    return null;
  }

  return plan === 'ESSENTIAL' ? 5 : 1;
}

function getTestValuationLimit(plan: string) {
  if (plan === 'PRO') {
    return null;
  }

  return plan === 'ESSENTIAL' ? 500 : 10;
}

function getTestFreeOnlyLimit(plan: string, freeLimit: number) {
  return plan === 'FREE' ? freeLimit : null;
}
