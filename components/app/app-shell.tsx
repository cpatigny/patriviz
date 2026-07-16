import type { ReactNode } from 'react';
import Link from 'next/link';

import { PatrivizLogo } from '@/components/app/patriviz-logo';
import { AppShellDesktopNav } from '@/components/app/app-shell-desktop-nav';
import { LegalAcceptanceGate } from '@/components/app/legal-acceptance-gate';
import { AppShellMobileMenuDeferred } from '@/components/app/app-shell-mobile-menu-deferred';
import { AppUserMenuDeferred } from '@/components/app/app-user-menu-deferred';
import { ThemeModeSelector } from '@/components/app/theme-mode-selector';
import type { AuthenticatedAppUser } from '@/lib/auth/app-shell-runtime';
import { APP_NAVIGATION_ITEMS } from '@/lib/constants/navigation';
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
    <div className="min-h-screen bg-background text-white">
      <header className="border-b border-border bg-background/85 backdrop-blur">
        <div className="mx-auto grid min-h-16 w-full max-w-7xl grid-cols-[2.75rem_minmax(0,1fr)_2.75rem] items-center gap-3 px-4 py-3 sm:px-6 min-[56rem]:flex min-[56rem]:gap-4 min-[56rem]:py-4 lg:px-10">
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

          <Link
            href={APP_ROUTES.dashboard}
            className="hidden shrink-0 transition-colors hover:text-zinc-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20 min-[56rem]:inline-flex min-[56rem]:items-center"
          >
            <PatrivizLogo />
          </Link>

          <div className="hidden flex-1 justify-center min-[56rem]:flex">
            <AppShellDesktopNav items={navigationItems} />
          </div>

          <div className="ml-auto hidden items-center justify-end gap-3 min-[56rem]:flex">
            <ThemeModeSelector />
            <AppUserMenuDeferred
              billingPlan={user.billingPlan}
              isAdmin={user.isAdmin}
              role={user.role}
              userEmail={user.email}
              userName={user.name}
            />
          </div>
        </div>
      </header>

      <main className="flex-1">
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
