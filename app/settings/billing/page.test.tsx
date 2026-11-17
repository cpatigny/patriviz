import { render, screen } from '@testing-library/react';

import { PORTFOLIO_SAFETY_CAPS } from '@/lib/billing/portfolio-safety-caps';

const mockGetAuthenticatedAppUser = jest.fn();
const mockRequireCurrentProfile = jest.fn();
const mockGetProfileBillingUsage = jest.fn();
const mockGetWithdrawalPreview = jest.fn();
const mockRefreshBillingSubscriptionFromStripeForProfile = jest.fn();
const mockStripeCustomerRetrieve = jest.fn();
const mockStripePaymentMethodsList = jest.fn();
const mockStripeSubscriptionRetrieve = jest.fn();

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

jest.mock('@/lib/billing/withdrawal-workflow', () => ({
  getWithdrawalPreview: mockGetWithdrawalPreview,
}));

jest.mock('@/lib/billing/subscription-refresh', () => ({
  refreshBillingSubscriptionFromStripeForProfile:
    mockRefreshBillingSubscriptionFromStripeForProfile,
}));

jest.mock('@/lib/billing/stripe', () => ({
  getStripeClient: () => ({
    customers: {
      retrieve: mockStripeCustomerRetrieve,
    },
    paymentMethods: {
      list: mockStripePaymentMethodsList,
    },
    subscriptions: {
      retrieve: mockStripeSubscriptionRetrieve,
    },
  }),
}));

jest.mock('@/lib/config/server-env', () => ({
  getServerEnv: () => ({
    STRIPE_ESSENTIAL_ANNUAL_PRICE_ID: 'price_essential_annual',
    STRIPE_ESSENTIAL_PRICE_ID: 'price_essential',
    STRIPE_PRO_ANNUAL_PRICE_ID: 'price_pro_annual',
    STRIPE_PRO_PRICE_ID: 'price_pro',
  }),
}));

jest.mock('./billing-plan-cards', () => ({
  BillingPlanCards: ({
    currentPlan,
    currentPlanInterval,
    hasPaidAccess,
    hasStripeCustomer,
    isCheckoutActivationPending,
  }: {
    currentPlan: string;
    currentPlanInterval?: string | null;
    hasPaidAccess: boolean;
    hasStripeCustomer: boolean;
    isCheckoutActivationPending?: boolean;
  }) => (
    <div>
      Plans disponibles {currentPlan} {hasStripeCustomer ? 'customer' : 'new'}
      {hasPaidAccess ? ' paid' : ' free'}
      {currentPlanInterval ? ` ${currentPlanInterval}` : ''}
      {isCheckoutActivationPending ? ' pending' : ''}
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
    process.env.PATRIVIZ_LEGACY_BILLING_ENABLED = 'true';
    mockGetWithdrawalPreview.mockResolvedValue({ status: 'no_contract' });
    mockGetAuthenticatedAppUser.mockResolvedValue({
      email: 'owner@example.com',
      requiresSubscriptionLegalAcceptance: false,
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
    mockStripeCustomerRetrieve.mockResolvedValue({
      default_source: null,
      deleted: false,
      invoice_settings: {
        default_payment_method: null,
      },
    });
    mockStripePaymentMethodsList.mockResolvedValue({ data: [] });
    mockStripeSubscriptionRetrieve.mockResolvedValue({
      default_payment_method: null,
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
      screen.queryByRole('link', { name: 'Se rétracter de mon abonnement' }),
    ).toBeNull();
    expect(screen.queryByText('Droit de rétractation')).toBeNull();

    expect(
      mockRefreshBillingSubscriptionFromStripeForProfile,
    ).toHaveBeenCalledWith('profile-1');
    expect(screen.getByRole('heading', { name: 'Abonnement' })).toBeTruthy();
    expect(screen.getAllByText('Gratuit')[0]).toBeTruthy();
    expect(screen.getByText('0 € / mois')).toBeTruthy();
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

  it('shows withdrawal only for a server-confirmed eligible contract', async () => {
    mockGetProfileBillingUsage.mockResolvedValue(
      createBillingUsage({
        subscription: { plan: 'PRO', subscriptionStatus: 'ACTIVE' },
      }),
    );
    mockGetWithdrawalPreview.mockResolvedValue({ status: 'eligible' });
    const { default: BillingSettingsPage } = await import('./page');
    render(await BillingSettingsPage());

    expect(mockGetWithdrawalPreview).toHaveBeenCalledWith({
      profileId: 'profile-1',
      userId: 'user-1',
    });
    expect(
      screen.getByRole('link', { name: 'Se rétracter de mon abonnement' }),
    ).toHaveAttribute('href', '/settings/billing/withdrawal');
    expect(
      screen.queryByRole('link', { name: 'Consulter ma rétractation' }),
    ).toBeNull();
  });

  it('keeps access to the registered withdrawal and receipt after returning to free', async () => {
    mockGetProfileBillingUsage.mockResolvedValue(createBillingUsage());
    mockGetWithdrawalPreview.mockResolvedValue({ status: 'accepted' });
    const { default: BillingSettingsPage } = await import('./page');
    render(await BillingSettingsPage());

    expect(
      screen.getByRole('link', { name: 'Consulter ma rétractation' }),
    ).toHaveAttribute('href', '/settings/billing/withdrawal');
    expect(
      screen.getByText(/téléchargez votre accusé de réception/),
    ).toBeTruthy();
    expect(
      screen.queryByRole('link', { name: 'Se rétracter de mon abonnement' }),
    ).toBeNull();
  });

  it.each(['expired', 'no_contract'])(
    'hides the block for a paid contract with %s eligibility',
    async (status) => {
      mockGetProfileBillingUsage.mockResolvedValue(
        createBillingUsage({
          subscription: { plan: 'PRO', subscriptionStatus: 'ACTIVE' },
        }),
      );
      mockGetWithdrawalPreview.mockResolvedValue({ status });
      const { default: BillingSettingsPage } = await import('./page');
      render(await BillingSettingsPage());

      expect(screen.queryByText('Droit de rétractation')).toBeNull();
      expect(
        screen.queryByRole('link', { name: /rétractation|rétracter/ }),
      ).toBeNull();
    },
  );

  it('keeps navigation to withdrawal during a provider outage without offering direct confirmation', async () => {
    mockGetProfileBillingUsage.mockResolvedValue(
      createBillingUsage({
        subscription: { plan: 'PRO', subscriptionStatus: 'ACTIVE' },
      }),
    );
    mockGetWithdrawalPreview.mockResolvedValue({ status: 'unavailable' });
    const { default: Page } = await import('./page');
    render(await Page());
    expect(
      screen.getByRole('link', { name: 'Accéder à la rétractation' }),
    ).toHaveAttribute('href', '/settings/billing/withdrawal');
    expect(
      screen.queryByRole('button', { name: 'Confirmer la rétractation' }),
    ).toBeNull();
  });

  it('keeps receipt history accessible when the new contract is expired', async () => {
    mockGetProfileBillingUsage.mockResolvedValue(createBillingUsage());
    mockGetWithdrawalPreview.mockResolvedValue({
      status: 'expired',
      hasHistory: true,
    });
    const { default: Page } = await import('./page');
    render(await Page());
    expect(
      screen.getByRole('link', { name: 'Consulter mes rétractations' }),
    ).toHaveAttribute('href', '/settings/billing/withdrawal#historique');
  });

  it('renders bounded high usage for the pro plan', async () => {
    mockGetProfileBillingUsage.mockResolvedValue(
      createBillingUsage({
        subscription: {
          cancelAtPeriodEnd: false,
          currentPeriodEnd: null,
          plan: 'PRO',
          priceId: 'price_pro_annual',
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

    expect(screen.getByText('12 / 100')).toBeTruthy();
    expect(screen.getByText(/850 \/ 100\s?000/u)).toBeTruthy();
    expect(screen.getByText(/120 \/ 5\s?000/u)).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Gérer mon abonnement' }),
    ).toBeTruthy();
    expect(
      screen.getByRole('progressbar', { name: 'Comptes suivis' }),
    ).toBeTruthy();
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

    expect(screen.getAllByText('Paiement en retard').length).toBeGreaterThan(0);
    expect(
      screen.getByText(
        'Stripe signale un paiement en retard. Votre accès payant est conservé temporairement, mais vous devez mettre à jour votre moyen de paiement.',
      ),
    ).toBeTruthy();
    expect(
      screen.getAllByRole('button', { name: 'Gérer mon abonnement' }).length,
    ).toBeGreaterThan(0);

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

  it('renders an unpaid subscription banner when paid access is suspended', async () => {
    mockGetProfileBillingUsage.mockResolvedValue(
      createBillingUsage({
        subscription: {
          cancelAtPeriodEnd: false,
          currentPeriodEnd: null,
          plan: 'PRO',
          stripeCustomerId: 'cus_123',
          subscriptionStatus: 'UNPAID',
        },
      }),
    );
    const { default: BillingSettingsPage } = await import('./page');

    render(await BillingSettingsPage());

    expect(screen.getByText('Abonnement impayé')).toBeTruthy();
    expect(
      screen.getByText(
        'Votre abonnement est impayé. Les limites gratuites s’appliquent jusqu’à régularisation du paiement dans Stripe.',
      ),
    ).toBeTruthy();
    expect(
      screen.getAllByRole('button', { name: 'Gérer mon abonnement' }).length,
    ).toBeGreaterThan(0);
  });

  it('renders a trial banner with payment-method continuation copy', async () => {
    mockGetProfileBillingUsage.mockResolvedValue(
      createBillingUsage({
        subscription: {
          cancelAtPeriodEnd: false,
          currentPeriodEnd: new Date('2026-08-07T00:00:00.000Z'),
          plan: 'PRO',
          priceId: 'price_pro',
          stripeCustomerId: 'cus_123',
          subscriptionStatus: 'TRIALING',
        },
      }),
    );
    const { default: BillingSettingsPage } = await import('./page');

    render(await BillingSettingsPage());

    expect(screen.getAllByText('Essai actif').length).toBeGreaterThan(0);
    expect(screen.getByText("Période d'essai active")).toBeTruthy();
    expect(
      screen.getByText(/Votre essai Pro est actif jusqu.*07\/08\/2026/u),
    ).toBeTruthy();
    expect(screen.getByText("0 € pendant l'essai")).toBeTruthy();
    expect(screen.getByText(/continuera en mensuel payant/u)).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Ajouter un moyen de paiement' }),
    ).toBeTruthy();
  });

  it('renders registered-card trial copy after a payment method is added', async () => {
    mockStripePaymentMethodsList.mockResolvedValue({
      data: [{ id: 'pm_card' }],
    });
    mockGetProfileBillingUsage.mockResolvedValue(
      createBillingUsage({
        subscription: {
          cancelAtPeriodEnd: false,
          currentPeriodEnd: new Date('2026-08-07T00:00:00.000Z'),
          plan: 'PRO',
          priceId: 'price_pro',
          stripeCustomerId: 'cus_123',
          subscriptionStatus: 'TRIALING',
        },
      }),
    );
    const { default: BillingSettingsPage } = await import('./page');

    render(await BillingSettingsPage());

    expect(screen.getByText(/Votre carte est enregistrée/u)).toBeTruthy();
    expect(screen.queryByText(/Si vous ajoutez une carte/u)).toBeNull();
    expect(
      screen.getAllByRole('button', { name: 'Gérer mon abonnement' }).length,
    ).toBeGreaterThan(0);
  });

  it('renders an incomplete payment banner after an unfinished checkout', async () => {
    mockGetProfileBillingUsage.mockResolvedValue(
      createBillingUsage({
        subscription: {
          cancelAtPeriodEnd: false,
          currentPeriodEnd: null,
          plan: 'PRO',
          stripeCustomerId: 'cus_123',
          subscriptionStatus: 'INCOMPLETE',
        },
      }),
    );
    const { default: BillingSettingsPage } = await import('./page');

    render(await BillingSettingsPage());

    expect(screen.getByText('Paiement incomplet')).toBeTruthy();
    expect(
      screen.getByText(
        'Le paiement n’a pas encore été finalisé. Vérifiez votre moyen de paiement ou terminez l’authentification bancaire dans Stripe.',
      ),
    ).toBeTruthy();
    expect(
      screen.getAllByRole('button', { name: 'Gérer mon abonnement' }).length,
    ).toBeGreaterThan(0);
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
        currentInterval: 'annual',
        currentPlan: 'PRO',
        effectiveAt: new Date('2026-06-30T00:00:00.000Z'),
        targetInterval: 'annual',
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

    expect(screen.getByText('Changement d’abonnement programmé')).toBeTruthy();
    expect(
      screen.getByText(
        'Votre formule Pro annuelle reste active jusqu’au 30/06/2026. La formule Essentiel annuelle prendra effet à cette date.',
      ),
    ).toBeTruthy();
  });

  it('renders a scheduled billing interval change returned by Stripe refresh', async () => {
    mockRefreshBillingSubscriptionFromStripeForProfile.mockResolvedValue({
      refreshed: true,
      scheduledPlanChange: {
        currentInterval: 'annual',
        currentPlan: 'ESSENTIAL',
        effectiveAt: new Date('2027-06-28T00:00:00.000Z'),
        targetInterval: 'monthly',
        targetPlan: 'ESSENTIAL',
      },
    });
    mockGetProfileBillingUsage.mockResolvedValue(
      createBillingUsage({
        subscription: {
          cancelAtPeriodEnd: false,
          currentPeriodEnd: new Date('2027-06-28T00:00:00.000Z'),
          plan: 'ESSENTIAL',
          priceId: 'price_essential_annual',
          stripeCustomerId: 'cus_123',
          subscriptionStatus: 'ACTIVE',
        },
      }),
    );
    const { default: BillingSettingsPage } = await import('./page');

    render(await BillingSettingsPage());

    expect(
      screen.getByText(
        'Votre facturation passera en mensuel le 28/06/2027. Votre formule Essentiel annuelle reste active jusque-là.',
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
          priceId: 'price_pro_annual',
          stripeCustomerId: 'cus_123',
          subscriptionStatus: 'ACTIVE',
        },
      }),
    );
    const { default: BillingSettingsPage } = await import('./page');

    render(await BillingSettingsPage());

    expect(
      screen.getByText(/Plans disponibles PRO customer paid\s+annual/u),
    ).toBeTruthy();
    expect(screen.getByText('69 € / an, soit 5,75 € / mois')).toBeTruthy();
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
      'Vous êtes maintenant sur le plan Essentiel : 5 comptes suivis, 500 supports, 5 000 opérations, 10 000 valorisations, 1 000 données fiscales manuelles, imports CSV portefeuille et fiscaux inclus.',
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
      screen.getByText('Plans disponibles FREE new free pending'),
    ).toBeTruthy();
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
      priceId: string | null;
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
        priceId: null,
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
      positionLimit: getTestPositionLimit(plan),
      taxHistoryEntryLimit: getTestTaxHistoryEntryLimit(plan),
      transactionLimit: getTestTransactionLimit(plan),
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
    return PORTFOLIO_SAFETY_CAPS.portfolioAccounts;
  }

  return plan === 'ESSENTIAL' ? 5 : 1;
}

function getTestValuationLimit(plan: string) {
  if (plan === 'PRO') {
    return PORTFOLIO_SAFETY_CAPS.valuations;
  }

  return plan === 'ESSENTIAL' ? 10_000 : 10;
}

function getTestPositionLimit(plan: string) {
  if (plan === 'PRO') {
    return PORTFOLIO_SAFETY_CAPS.positions;
  }

  return plan === 'ESSENTIAL' ? 500 : 10;
}

function getTestTransactionLimit(plan: string) {
  if (plan === 'PRO') {
    return PORTFOLIO_SAFETY_CAPS.transactions;
  }

  return plan === 'ESSENTIAL' ? 5_000 : 50;
}

function getTestTaxHistoryEntryLimit(plan: string) {
  if (plan === 'PRO') {
    return PORTFOLIO_SAFETY_CAPS.taxHistoryEntries;
  }

  return plan === 'ESSENTIAL' ? 1_000 : 100;
}
