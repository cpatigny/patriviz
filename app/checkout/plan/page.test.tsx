import { describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';

const mockGetAuthenticatedAppUser = jest.fn<() => Promise<unknown>>();
const mockRequireCurrentProfile = jest.fn<() => Promise<unknown>>();
const mockFindCurrentLegalAcceptance = jest.fn<() => Promise<unknown>>();
const mockRedirect = jest.fn<(href: string) => void>();

jest.mock('next/navigation', () => ({
  redirect: (href: string) => mockRedirect(href),
}));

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

jest.mock('@/lib/legal/legal-acceptance-repository', () => ({
  findCurrentLegalAcceptance: mockFindCurrentLegalAcceptance,
}));

jest.mock('./checkout-plan-actions', () => ({
  CheckoutPlanActions: ({
    billingInterval,
    plan,
    requiresLegalAcceptance,
  }: {
    billingInterval: string;
    plan: string;
    requiresLegalAcceptance: boolean;
  }) => (
    <div>
      Confirmer le plan {plan} {billingInterval}{' '}
      {requiresLegalAcceptance ? 'avec acceptation' : 'deja accepte'}
    </div>
  ),
}));

jest.mock('./checkout-plan-selector', () => ({
  CheckoutPlanSelector: ({
    selectedInterval,
    selectedPlan,
  }: {
    selectedInterval: string;
    selectedPlan: string;
  }) => (
    <div>
      Selection du plan {selectedPlan} {selectedInterval}
    </div>
  ),
}));

describe('CheckoutPlanPage', () => {
  beforeEach(() => {
    process.env.PATRIVIZ_LEGACY_BILLING_ENABLED = 'true';
    jest.clearAllMocks();
    mockGetAuthenticatedAppUser.mockResolvedValue({
      email: 'owner@example.com',
      name: 'Owner',
      role: 'USER',
    });
    mockRequireCurrentProfile.mockResolvedValue({
      profile: { id: 'profile-1' },
      userId: 'user-1',
    });
    mockFindCurrentLegalAcceptance.mockResolvedValue(null);
  });

  it('renders the selected essential checkout plan with monthly billing by default', async () => {
    const { default: CheckoutPlanPage } = await import('./page');

    render(
      await CheckoutPlanPage({
        searchParams: Promise.resolve({ plan: 'ESSENTIAL' }),
      }),
    );

    expect(
      screen.getByRole('heading', { name: 'Finaliser Essentiel' }),
    ).toBeVisible();
    expect(screen.getByText('Récapitulatif')).toBeVisible();
    expect(screen.getByText('Facturation mensuelle')).toBeVisible();
    expect(screen.getByText('4,99 €')).toBeVisible();
    expect(
      screen.getByText(
        /5 comptes · 500 supports · 5\s?000 opérations · 10\s?000 valorisations · 1\s?000 données fiscales/u,
      ),
    ).toBeVisible();
    expect(
      screen.getByText(
        'Facturation chaque mois. Résiliable à tout moment depuis les paramètres.',
      ),
    ).toBeVisible();
    expect(
      screen.queryByText('Imports CSV portefeuille et fiscaux inclus'),
    ).toBeNull();
    expect(
      screen.getByText('Selection du plan ESSENTIAL monthly'),
    ).toBeVisible();
    expect(
      screen.getByText('Confirmer le plan ESSENTIAL monthly avec acceptation'),
    ).toBeVisible();
  });

  it('renders the selected pro checkout plan with annual billing', async () => {
    const { default: CheckoutPlanPage } = await import('./page');

    render(
      await CheckoutPlanPage({
        searchParams: Promise.resolve({ interval: 'annual', plan: 'PRO' }),
      }),
    );

    expect(
      screen.getByRole('heading', { name: 'Finaliser Pro' }),
    ).toBeVisible();
    expect(screen.getByText('Facturation annuelle')).toBeVisible();
    expect(screen.getByText('69 €')).toBeVisible();
    expect(screen.getByText('soit 5,75 € / mois')).toBeVisible();
    expect(
      screen.getByText(
        /100 comptes · 5\s?000 supports · 50\s?000 opérations · 100\s?000 valorisations · 5\s?000 données fiscales/u,
      ),
    ).toBeVisible();
    expect(
      screen.getByText(
        'Renouvellement automatique annuel. Résiliable à tout moment depuis les paramètres.',
      ),
    ).toBeVisible();
    expect(
      screen.getByText('Confirmer le plan PRO annual avec acceptation'),
    ).toBeVisible();
  });

  it('does not require legal acceptance again when current versions were accepted', async () => {
    const { default: CheckoutPlanPage } = await import('./page');

    mockFindCurrentLegalAcceptance.mockResolvedValue({
      acceptedAt: new Date('2026-05-29T10:00:00.000Z'),
    });

    render(
      await CheckoutPlanPage({
        searchParams: Promise.resolve({ plan: 'ESSENTIAL' }),
      }),
    );

    expect(
      screen.getByText('Confirmer le plan ESSENTIAL monthly deja accepte'),
    ).toBeVisible();
  });

  it('redirects invalid plan requests to pricing', async () => {
    const { default: CheckoutPlanPage } = await import('./page');

    await CheckoutPlanPage({
      searchParams: Promise.resolve({ plan: 'FREE' }),
    });

    expect(mockRedirect).toHaveBeenCalledWith('/settings/billing');
  });
});
