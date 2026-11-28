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
  SignOutButton: ({
    className,
    iconOnly,
  }: {
    className?: string;
    iconOnly?: boolean;
  }) => (
    <button
      aria-label={iconOnly ? 'Se déconnecter' : undefined}
      className={className}
      type="button"
    >
      {iconOnly ? null : 'Se déconnecter'}
    </button>
  ),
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
  it('reuses the app sidebar for the public demo without private account actions', async () => {
    const { DemoShell } = await import('@/app/demo/demo-shell');
    render(
      <DemoShell>
        <div>Démo</div>
      </DemoShell>,
    );

    const sidebar = screen.getByRole('complementary', {
      name: 'Espace Patriviz',
    });
    expect(sidebar.querySelector('a[href="/demo"]')).not.toBeNull();
    expect(sidebar.querySelector('a[href="/demo/comptes"]')).not.toBeNull();
    expect(sidebar.querySelector('a[href="/settings"]')).toBeNull();
    expect(sidebar.querySelector('a[href="/admin"]')).toBeNull();
    expect(sidebar).not.toHaveTextContent('Se déconnecter');
  });
  it('keeps the Patriviz mark beside the wordmark in the application identity', async () => {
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

    const desktopIdentity = screen
      .getByRole('complementary', { name: 'Espace Patriviz' })
      .querySelector('a');

    expect(desktopIdentity).toBeDefined();
    expect(desktopIdentity?.querySelector('svg')).not.toBeNull();
    expect(desktopIdentity).toHaveTextContent('Patriviz');
  });

  it('renders the desktop application navigation as a financial workspace sidebar', async () => {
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

    const sidebar = screen.getByRole('complementary', {
      name: 'Espace Patriviz',
    });
    expect(sidebar).toContainElement(
      screen.getByRole('navigation', { name: 'Navigation principale' }),
    );
    expect(sidebar).toContainElement(
      sidebar.querySelector('a[href="/dashboard"]'),
    );
    expect(
      screen.queryByRole('link', { name: APP_SHELL_COPY.subscription }),
    ).toBeNull();
    expect(sidebar).toContainElement(
      screen.getByRole('link', { name: APP_SHELL_COPY.settings }),
    );
    expect(sidebar).toContainElement(
      screen.getByRole('link', { name: 'Support' }),
    );
  });

  it('shows sign-out below support and keeps identity informational', async () => {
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

    const sidebar = screen.getByRole('complementary', {
      name: 'Espace Patriviz',
    });

    expect(sidebar).toHaveClass('overflow-y-auto');
    expect(sidebar).toHaveTextContent('Clement');
    expect(sidebar).toHaveTextContent('user@example.com');
    expect(sidebar).not.toHaveTextContent('Utilisateur');
    expect(
      screen.queryByRole('button', { name: APP_SHELL_COPY.openUserMenu }),
    ).not.toBeInTheDocument();
    const profileBlock = sidebar.querySelector(
      '[data-slot="desktop-profile-identity"]',
    );
    expect(profileBlock).toHaveTextContent('C');
    const signOut = screen.getByRole('button', { name: 'Se déconnecter' });
    const support = screen.getByRole('link', { name: 'Support' });
    expect(signOut).toBeVisible();
    expect(signOut).toHaveClass('min-h-10', 'w-full', 'rounded-lg');
    expect(profileBlock).not.toContainElement(signOut);
    expect(
      support.compareDocumentPosition(signOut) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      signOut.closest('[data-slot="desktop-session-actions"]'),
    ).not.toBeNull();
  });

  it.each([
    [USER_ROLES.admin, 'Administrateur'],
    [USER_ROLES.owner, 'Propriétaire'],
  ])('shows the %s role as a dedicated badge', async (role, label) => {
    const { AppShell } = await import('./app-shell');

    render(
      <AppShell
        user={{
          billingPlan: BILLING_PLANS.free,
          email: 'user@example.com',
          id: 'user-id',
          isAdmin: true,
          name: 'Clement Avec Un Nom Suffisamment Long',
          globalLegalAcceptanceMode: 'initial',
          profileId: 'profile-1',
          requiresGlobalLegalAcceptance: false,
          requiresSubscriptionLegalAcceptance: false,
          role,
          subscriptionLegalAcceptanceMode: 'initial',
        }}
      >
        <main>Tableau</main>
      </AppShell>,
    );

    const profileBlock = screen
      .getByRole('complementary', { name: 'Espace Patriviz' })
      .querySelector('[data-slot="desktop-profile-identity"]');
    const badge = screen.getByText(label);

    expect(profileBlock).toContainElement(badge);
    expect(badge).toHaveAttribute('data-slot', 'desktop-role-badge');
    expect(badge).toHaveClass('bg-accent/12', 'text-accent');
  });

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
