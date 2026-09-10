import type { ReactNode } from 'react';
import Link from 'next/link';
import { AnalyticsJourney } from '@/components/analytics/analytics-journey';

import { PatrivizLogo } from '@/components/app/patriviz-logo';
import { AppShellDesktopNav } from '@/components/app/app-shell-desktop-nav';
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

/**
 * Shared protected application shell with global navigation and session
 * controls for desktop and mobile surfaces.
 */
export function AppShell({ children, user }: AppShellProps) {
  const navigationItems = APP_NAVIGATION_ITEMS.filter(
    (item) => !item.requiresAdmin || user.isAdmin,
  );

  return (
    <div className="min-h-screen bg-background text-foreground">
      <AnalyticsJourney />
      <header className="border-b border-border bg-background/85 backdrop-blur min-[56rem]:hidden">
        <div className="mx-auto grid min-h-16 w-full grid-cols-[2.75rem_minmax(0,1fr)_2.75rem] items-center gap-3 px-4 py-3 sm:px-6">
          <div className="col-start-1 row-start-1 flex items-center justify-start min-[56rem]:hidden">
            <AppShellMobileMenuDeferred
              billingPlan={user.billingPlan}
              isAdmin={user.isAdmin}
              items={navigationItems}
              role={user.role}
              userEmail={user.email}
              userName={user.name}
            />
            <Link
              href={APP_ROUTES.dashboard}
              className="absolute left-1/2 inline-flex min-h-11 -translate-x-1/2 items-center justify-center transition-colors hover:text-zinc-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20 min-[56rem]:static min-[56rem]:min-h-0 min-[56rem]:translate-x-0"
            >
              <PatrivizLogo size="sm" wordmarkClassName="leading-none" />
            </Link>
          </div>

          <div className="col-start-3 row-start-1 flex items-center justify-end min-[56rem]:hidden">
            <ThemeModeSelector />
          </div>
        </div>
      </header>

      <aside
        aria-label="Espace Patriviz"
        className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col overflow-y-auto overscroll-contain border-r border-border bg-card/55 px-4 py-5 backdrop-blur min-[56rem]:flex"
      >
        <Link
          href={APP_ROUTES.dashboard}
          className="inline-flex w-fit rounded-xl px-2 py-1 transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30"
        >
          <PatrivizLogo />
        </Link>
        <div className="mt-8 flex-1">
          <AppShellDesktopNav items={navigationItems} layout="vertical" />
        </div>
        <div className="mt-6 space-y-4 border-t border-border pt-4">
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
        </div>
      </aside>

      <main className="flex-1 min-[56rem]:pl-64">
        {user.requiresGlobalLegalAcceptance &&
        user.requiresSubscriptionLegalAcceptance ? (
          <LegalAcceptanceGate
            globalMode={user.globalLegalAcceptanceMode}
            scope="combined"
            subscriptionMode={user.subscriptionLegalAcceptanceMode}
          />
        ) : user.requiresGlobalLegalAcceptance ? (
          <LegalAcceptanceGate
            globalMode={user.globalLegalAcceptanceMode}
            scope="global"
          />
        ) : user.requiresSubscriptionLegalAcceptance ? (
          <LegalAcceptanceGate
            subscriptionMode={user.subscriptionLegalAcceptanceMode}
            scope="subscription"
          />
        ) : (
          children
        )}
      </main>
    </div>
  );
}

function createUserInitials(name: string | null, email: string) {
  const source = name?.trim() || email.split('@')[0] || 'P';
  const parts = source.split(/\s+/u).filter(Boolean);

  return (
    parts.length > 1 ? `${parts[0]![0]}${parts.at(-1)![0]}` : source[0]
  )?.toLocaleUpperCase('fr-FR');
}
