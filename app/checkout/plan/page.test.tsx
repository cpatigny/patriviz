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
    plan,
    requiresLegalAcceptance,
  }: {
    plan: string;
    requiresLegalAcceptance: boolean;
  }) => (
    <div>
      Confirmer le plan {plan}{' '}
      {requiresLegalAcceptance ? 'avec acceptation' : 'déjà accepté'}
    </div>
  ),
}));

jest.mock('./checkout-plan-selector', () => ({
  CheckoutPlanSelector: ({ selectedPlan }: { selectedPlan: string }) => (
    <div>Sélection du plan {selectedPlan}</div>
  ),
}));

describe('CheckoutPlanPage', () => {
  beforeEach(() => {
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

  it('renders the selected essential checkout plan', async () => {
    const { default: CheckoutPlanPage } = await import('./page');

    render(
      await CheckoutPlanPage({
        searchParams: Promise.resolve({ plan: 'ESSENTIAL' }),
      }),
    );

    expect(
      screen.getByRole('heading', { name: 'Finaliser Essentiel' }),
    ).toBeVisible();
    expect(screen.getByText('6 €')).toBeVisible();
    expect(screen.getByText('5 comptes suivis')).toBeVisible();
    expect(screen.getByText(/10\s?000 valorisations/u)).toBeVisible();
    expect(screen.getByText(/Jusqu’à 500 supports/u)).toBeVisible();
    expect(screen.getByText(/Jusqu’à 5\s?000 opérations/u)).toBeVisible();
    expect(
      screen.getByText('Imports CSV portefeuille et fiscaux inclus'),
    ).toBeVisible();
    expect(screen.getByText('Sélection du plan ESSENTIAL')).toBeVisible();
    expect(
      screen.getByText('Confirmer le plan ESSENTIAL avec acceptation'),
    ).toBeVisible();
  });

  it('renders the selected pro checkout plan', async () => {
    const { default: CheckoutPlanPage } = await import('./page');

    render(
      await CheckoutPlanPage({
        searchParams: Promise.resolve({ plan: 'PRO' }),
      }),
    );

    expect(
      screen.getByRole('heading', { name: 'Finaliser Pro' }),
    ).toBeVisible();
    expect(screen.getByText('9 €')).toBeVisible();
    expect(screen.getByText('Jusqu’à 100 comptes suivis')).toBeVisible();
    expect(screen.getByText(/Jusqu’à 100\s?000 valorisations/u)).toBeVisible();
    expect(
      screen.getByText(/Jusqu’à 5\s?000 données fiscales manuelles/u),
    ).toBeVisible();
    expect(
      screen.getByText('Confirmer le plan PRO avec acceptation'),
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
      screen.getByText('Confirmer le plan ESSENTIAL déjà accepté'),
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
