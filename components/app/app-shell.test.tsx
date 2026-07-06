import { describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { USER_ROLES } from '@/lib/constants/auth';
import { APP_SHELL_COPY } from '@/lib/constants/navigation';
import { BILLING_PLANS } from '@/lib/billing/billing-plans';

jest.mock('next/navigation', () => ({
  usePathname: () => '/dashboard',
}));

jest.mock('next-auth/react', () => ({
  signOut: jest.fn(),
}));

jest.mock('@/components/auth/sign-out-button', () => ({
  SignOutButton: () => <button type="button">Se deconnecter</button>,
}));

jest.mock('@/components/auth/sign-out-menu-item', () => ({
  SignOutMenuItem: () => <button type="button">Se deconnecter</button>,
}));

jest.mock('@/components/app/legal-acceptance-gate', () => ({
  LegalAcceptanceGate: ({
    globalMode,
    scope,
    subscriptionMode,
  }: {
    globalMode?: string;
    scope: string;
    subscriptionMode?: string;
  }) => (
    <section>
      Acceptation legale requise {scope} {globalMode ?? '-'}{' '}
      {subscriptionMode ?? '-'}
    </section>
  ),
}));

describe('AppShell', () => {
  it('shows a dedicated theme button in the visible app header', async () => {
    const { AppShell } = await import('./app-shell');

    render(
      <AppShell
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
      >
        <main>Tableau</main>
      </AppShell>,
    );

    expect(
      screen.getAllByRole('button', {
        name: APP_SHELL_COPY.themeButtonLabel,
      }).length,
    ).toBeGreaterThan(0);
  });

  it('shows the legal acceptance gate instead of protected content when required', async () => {
    const { AppShell } = await import('./app-shell');

    render(
      <AppShell
        user={{
          billingPlan: BILLING_PLANS.free,
          email: 'user@example.com',
          id: 'user-id',
          isAdmin: false,
          name: 'Clement',
          globalLegalAcceptanceMode: 'update',
          profileId: 'profile-1',
          requiresGlobalLegalAcceptance: true,
          requiresSubscriptionLegalAcceptance: false,
          role: USER_ROLES.user,
          subscriptionLegalAcceptanceMode: 'initial',
        }}
      >
        <main>Tableau</main>
      </AppShell>,
    );

    expect(
      screen.getByText('Acceptation legale requise global update -'),
    ).toBeVisible();
    expect(screen.queryByText('Tableau')).not.toBeInTheDocument();
  });

  it('shows the subscription legal acceptance gate after global acceptance', async () => {
    const { AppShell } = await import('./app-shell');

    render(
      <AppShell
        user={{
          billingPlan: BILLING_PLANS.essential,
          email: 'user@example.com',
          id: 'user-id',
          isAdmin: false,
          name: 'Clement',
          globalLegalAcceptanceMode: 'initial',
          profileId: 'profile-1',
          requiresGlobalLegalAcceptance: false,
          requiresSubscriptionLegalAcceptance: true,
          role: USER_ROLES.user,
          subscriptionLegalAcceptanceMode: 'update',
        }}
      >
        <main>Tableau</main>
      </AppShell>,
    );

    expect(
      screen.getByText('Acceptation legale requise subscription - update'),
    ).toBeVisible();
    expect(screen.queryByText('Tableau')).not.toBeInTheDocument();
  });

  it('shows one combined legal acceptance gate when both paid scopes are required', async () => {
    const { AppShell } = await import('./app-shell');

    render(
      <AppShell
        user={{
          billingPlan: BILLING_PLANS.essential,
          email: 'user@example.com',
          id: 'user-id',
          isAdmin: false,
          name: 'Clement',
          globalLegalAcceptanceMode: 'update',
          profileId: 'profile-1',
          requiresGlobalLegalAcceptance: true,
          requiresSubscriptionLegalAcceptance: true,
          role: USER_ROLES.user,
          subscriptionLegalAcceptanceMode: 'update',
        }}
      >
        <main>Tableau</main>
      </AppShell>,
    );

    expect(
      screen.getByText('Acceptation legale requise combined update update'),
    ).toBeVisible();
    expect(screen.queryByText('Tableau')).not.toBeInTheDocument();
  });
});
