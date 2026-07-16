import { describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { USER_ROLES } from '@/lib/constants/auth';
import { APP_SHELL_COPY } from '@/lib/constants/navigation';
import { BILLING_PLANS } from '@/lib/billing/billing-plans';

jest.mock('next/navigation', () => ({
  usePathname: () => '/',
}));

jest.mock('next-auth/react', () => ({
  signOut: jest.fn(),
}));

describe('AuthenticatedPublicHeaderMenu', () => {
  it('shows protected navigation and the account menu for signed-in users', async () => {
    const { AuthenticatedPublicHeaderMenu } =
      await import('./authenticated-public-header-menu');

    render(
      <AuthenticatedPublicHeaderMenu
        user={{
          billingPlan: BILLING_PLANS.free,
          email: 'user@example.com',
          id: 'user-id',
          isAdmin: false,
          name: 'Clement',
          globalLegalAcceptanceMode: 'initial',
          profileId: 'profile-1',
          requiresGlobalLegalAcceptance: false,
          requiresSubscriptionLegalAcceptance: false,
          role: USER_ROLES.user,
          subscriptionLegalAcceptanceMode: 'initial',
        }}
      />,
    );

    expect(
      screen.getByRole('link', { name: 'Tableau de bord' }),
    ).toHaveAttribute('href', '/dashboard');
    expect(screen.getByRole('link', { name: 'Comptes' })).toHaveAttribute(
      'href',
      '/accounts',
    );
    expect(
      screen.getByRole('link', { name: 'Comptes' }).closest('div'),
    ).toHaveClass('2xl:flex');
    expect(screen.queryByRole('link', { name: 'Administration' })).toBeNull();
    expect(
      screen.getByRole('button', { name: 'Ouvrir le menu' }),
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Ouvrir le menu' }).closest('div'),
    ).toHaveClass('2xl:hidden');
    expect(
      screen.getByRole('button', { name: 'Ouvrir le menu utilisateur' }),
    ).toBeVisible();
    expect(
      screen.getAllByRole('button', {
        name: APP_SHELL_COPY.themeButtonLabel,
      }).length,
    ).toBeGreaterThan(0);
  });
});
