import { describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import Link from 'next/link';

import type { AuthenticatedAppUser } from '@/lib/auth/app-shell-runtime';
import { BILLING_PLANS } from '@/lib/billing/billing-plans';
import { USER_ROLES } from '@/lib/constants/auth';
import { AUTH_ERROR_CODES } from '@/lib/constants/auth-errors';
import { LOGIN_COPY } from '@/lib/constants/login';

const mockGetOptionalAuthenticatedAppUser =
  jest.fn<() => Promise<AuthenticatedAppUser | null>>();
const mockRedirect = jest.fn<(href: string) => void>();

jest.mock('@/lib/auth/app-shell-runtime', () => ({
  getOptionalAuthenticatedAppUser: () => mockGetOptionalAuthenticatedAppUser(),
}));

jest.mock('next/navigation', () => ({
  redirect: (href: string) => mockRedirect(href),
}));

jest.mock('@/components/app/public-header-server', () => ({
  PublicHeaderServer: () => {
    return <Link href="/">Patriviz</Link>;
  },
}));

jest.mock('@/components/auth/sign-in-button', () => ({
  SignInButton: ({ redirectTo }: { redirectTo?: string }) => (
    <button data-redirect-to={redirectTo} type="submit">
      Continuer avec Google
    </button>
  ),
}));

describe('LoginPage', () => {
  it('renders the Google login entry with legal links', async () => {
    const { default: LoginPage } = await import('./page');

    mockGetOptionalAuthenticatedAppUser.mockResolvedValue(null);

    render(await LoginPage({ searchParams: Promise.resolve({}) }));

    expect(
      screen.getByRole('heading', {
        name: 'Créer votre espace ou vous connecter',
      }),
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Continuer avec Google' }),
    ).toBeVisible();
    expect(
      screen
        .getByRole('button', { name: 'Continuer avec Google' })
        .getAttribute('data-redirect-to'),
    ).toBe('/dashboard');
    const termsLink = screen.getByRole('link', {
      name: 'Conditions d’utilisation',
    });
    const privacyLink = screen.getByRole('link', {
      name: 'Politique de confidentialité',
    });

    expect(termsLink).toHaveAttribute('href', '/terms');
    expect(termsLink).toHaveClass('underline', 'hover:no-underline');
    expect(privacyLink).toHaveAttribute('href', '/privacy-policy');
    expect(privacyLink).toHaveClass('underline', 'hover:no-underline');
    expect(
      screen.getByText('1 compte gratuit, sans carte bancaire.'),
    ).toBeVisible();
    expect(screen.getByText(/Lors de votre première connexion/u)).toBeVisible();
    expect(
      screen.getByText(/Après Google, une étape de confirmation/u),
    ).toBeVisible();
    expect(
      screen.queryByText(/En continuant avec Google, vous acceptez/u),
    ).toBeNull();
  });

  it('shows the access denied message returned by the auth policy', async () => {
    const { default: LoginPage } = await import('./page');

    mockGetOptionalAuthenticatedAppUser.mockResolvedValue(null);

    render(
      await LoginPage({
        searchParams: Promise.resolve({
          error: AUTH_ERROR_CODES.accessDenied,
        }),
      }),
    );

    expect(screen.getByText(LOGIN_COPY.accessDenied)).toBeVisible();
  });

  it('redirects authenticated users to the dashboard', async () => {
    const { default: LoginPage } = await import('./page');

    mockGetOptionalAuthenticatedAppUser.mockResolvedValue({
      billingPlan: BILLING_PLANS.free,
      email: 'user@example.com',
      id: 'user-id',
      isAdmin: false,
      name: 'User',
      globalLegalAcceptanceMode: 'initial',
      profileId: 'profile-1',
      requiresGlobalLegalAcceptance: false,
      requiresSubscriptionLegalAcceptance: false,
      role: USER_ROLES.user,
      subscriptionLegalAcceptanceMode: 'initial',
    });

    await LoginPage({ searchParams: Promise.resolve({}) });

    expect(mockRedirect).toHaveBeenCalledWith('/dashboard');
  });

  it('preserves paid plan intent through Google login', async () => {
    const { default: LoginPage } = await import('./page');

    mockGetOptionalAuthenticatedAppUser.mockResolvedValue(null);

    render(
      await LoginPage({
        searchParams: Promise.resolve({
          interval: 'annual',
          next: '/checkout/plan',
          plan: 'ESSENTIAL',
        }),
      }),
    );

    expect(
      screen
        .getByRole('button', { name: 'Continuer avec Google' })
        .getAttribute('data-redirect-to'),
    ).toBe('/checkout/plan?interval=annual&plan=ESSENTIAL');
  });
});
