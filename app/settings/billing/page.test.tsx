import { render, screen } from '@testing-library/react';

const mockGetAuthenticatedAppUser = jest.fn();
const mockRequireCurrentProfile = jest.fn();
const mockGetProfileBillingUsage = jest.fn();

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

jest.mock('./billing-actions', () => ({
  BillingActions: ({ selectedPlan }: { selectedPlan?: string | null }) => (
    <div>Actions facturation {selectedPlan ?? 'aucun plan'}</div>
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
  });

  it('renders the free plan state', async () => {
    mockGetProfileBillingUsage.mockResolvedValue(
      createBillingUsage({
        usage: { portfolioAccountCount: 0, valuationCount: 9 },
      }),
    );
    const { default: BillingSettingsPage } = await import('./page');

    render(await BillingSettingsPage());

    expect(screen.getByRole('heading', { name: 'Abonnement' })).toBeTruthy();
    expect(screen.getAllByText('Gratuit')[0]).toBeTruthy();
    expect(screen.getByText('0 €')).toBeTruthy();
    expect(screen.getByText('0 / 1')).toBeTruthy();
    expect(screen.getByText('9 / 10')).toBeTruthy();
    expect(screen.getByText('Utilisation du plan')).toBeTruthy();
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
        usage: { portfolioAccountCount: 12, valuationCount: 850 },
      }),
    );
    const { default: BillingSettingsPage } = await import('./page');

    render(await BillingSettingsPage());

    expect(screen.getAllByText('12 / illimité').length).toBeGreaterThan(0);
    expect(screen.getAllByText('850 / illimité').length).toBeGreaterThan(0);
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
  });

  it('passes a valid selected plan to billing actions', async () => {
    mockGetProfileBillingUsage.mockResolvedValue(createBillingUsage());
    const { default: BillingSettingsPage } = await import('./page');

    render(
      await BillingSettingsPage({
        searchParams: Promise.resolve({ plan: 'PRO' }),
      }),
    );

    expect(screen.getByText('Actions facturation PRO')).toBeTruthy();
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

  return {
    entitlements: {
      accessPlan: subscription?.plan ?? 'FREE',
      portfolioAccountLimit: subscription?.plan === 'PRO' ? null : 1,
      valuationLimit: subscription?.plan === 'PRO' ? null : 10,
    },
    subscription,
    usage: {
      portfolioAccountCount: 0,
      valuationCount: 0,
      ...input.usage,
    },
  };
}
