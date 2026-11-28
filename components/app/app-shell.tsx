import type { ReactNode } from 'react';

import { AppShellDesktopNav } from '@/components/app/app-shell-desktop-nav';
import { AppShellFrame } from '@/components/app/app-shell-frame';
import { LegalAcceptanceGate } from '@/components/app/legal-acceptance-gate';
import { AppShellMobileMenuDeferred } from '@/components/app/app-shell-mobile-menu-deferred';
import { ThemeModeSelector } from '@/components/app/theme-mode-selector';
import { SignOutButton } from '@/components/auth/sign-out-button';
import type { AuthenticatedAppUser } from '@/lib/auth/app-shell-runtime';
import { USER_ROLE_LABELS, USER_ROLES } from '@/lib/constants/auth';
import {
  APP_NAVIGATION_ITEMS,
  APP_SECONDARY_NAVIGATION_ITEMS,
} from '@/lib/constants/navigation';
import { APP_ROUTES } from '@/lib/constants/routes';

type AppShellProps = {
  children: ReactNode;
  user: AuthenticatedAppUser;
};

/** Shared protected application shell with navigation and session controls. */
export function AppShell({ children, user }: AppShellProps) {
  const navigationItems = APP_NAVIGATION_ITEMS.filter(
    (item) => !item.requiresAdmin || user.isAdmin,
  );

  return (
    <AppShellFrame
      homeHref={APP_ROUTES.dashboard}
      mobileMenu={
        <AppShellMobileMenuDeferred
          billingPlan={user.billingPlan}
          isAdmin={user.isAdmin}
          items={navigationItems}
          role={user.role}
          userEmail={user.email}
          userName={user.name}
        />
      }
      navigationItems={navigationItems}
      sidebarFooter={<PrivateSidebarFooter user={user} />}
    >
      {renderAppShellContent(children, user)}
    </AppShellFrame>
  );
}

function PrivateSidebarFooter({ user }: { user: AuthenticatedAppUser }) {
  return (
    <>
      <AppShellDesktopNav
        ariaLabel="Navigation du compte"
        items={APP_SECONDARY_NAVIGATION_ITEMS}
        layout="vertical"
      />
      <div
        className="border-t border-border pt-4"
        data-slot="desktop-session-actions"
      >
        <SignOutButton
          kind="minimal"
          className="min-h-10 w-full justify-start gap-3 rounded-lg px-3.5 text-sm font-medium text-muted-foreground hover:bg-app-fill-hover hover:text-foreground"
        />
      </div>
      <div className="flex items-center justify-between border-y border-border px-2 py-4">
        <span className="text-xs font-medium text-muted-foreground">
          Apparence
        </span>
        <ThemeModeSelector />
      </div>
      <div
        className="grid grid-cols-[2.25rem_minmax(0,1fr)] items-start gap-3 px-2"
        data-slot="desktop-profile-identity"
      >
        <span
          aria-hidden="true"
          className="flex size-9 items-center justify-center rounded-lg bg-accent/12 text-xs font-semibold text-accent"
        >
          {createUserInitials(user.name, user.email)}
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-foreground">
            {user.name ?? 'Utilisateur Patriviz'}
          </p>
          <p
            className="mt-0.5 truncate text-xs text-muted-foreground"
            title={user.email}
          >
            {user.email}
          </p>
          {user.role !== USER_ROLES.user ? (
            <span
              className="mt-2 inline-flex rounded-md bg-accent/12 px-2 py-1 text-[0.6875rem] font-medium leading-none text-accent"
              data-slot="desktop-role-badge"
            >
              {USER_ROLE_LABELS[user.role]}
            </span>
          ) : null}
        </div>
      </div>
    </>
  );
}

function renderAppShellContent(
  children: ReactNode,
  user: AuthenticatedAppUser,
) {
  if (
    user.requiresGlobalLegalAcceptance &&
    user.requiresSubscriptionLegalAcceptance
  ) {
    return (
      <LegalAcceptanceGate
        globalMode={user.globalLegalAcceptanceMode}
        scope="combined"
        subscriptionMode={user.subscriptionLegalAcceptanceMode}
      />
    );
  }
  if (user.requiresGlobalLegalAcceptance) {
    return (
      <LegalAcceptanceGate
        globalMode={user.globalLegalAcceptanceMode}
        scope="global"
      />
    );
  }
  if (user.requiresSubscriptionLegalAcceptance) {
    return (
      <LegalAcceptanceGate
        subscriptionMode={user.subscriptionLegalAcceptanceMode}
        scope="subscription"
      />
    );
  }
  return children;
}

function createUserInitials(name: string | null, email: string) {
  const source = name?.trim() || email.split('@')[0] || 'P';
  const parts = source.split(/\s+/u).filter(Boolean);

  return (
    parts.length > 1 ? `${parts[0]![0]}${parts.at(-1)![0]}` : source[0]
  )?.toLocaleUpperCase('fr-FR');
}
