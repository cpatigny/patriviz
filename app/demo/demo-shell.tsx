import type { ReactNode } from 'react';

import { AppShellDemoMobileMenu } from '@/components/app/app-shell-demo-mobile-menu';
import { AppShellFrame } from '@/components/app/app-shell-frame';
import { ThemeModeSelector } from '@/components/app/theme-mode-selector';
import { DEMO_NAVIGATION_ITEMS } from '@/lib/constants/navigation';
import { APP_ROUTES } from '@/lib/constants/routes';

/** Reuses the application layout while keeping demo routes anonymous. */
export function DemoShell({ children }: { children: ReactNode }) {
  return (
    <AppShellFrame
      homeHref={APP_ROUTES.demo}
      mobileMenu={<AppShellDemoMobileMenu />}
      navigationItems={DEMO_NAVIGATION_ITEMS}
      sidebarFooter={
        <>
          <p className="text-sm text-muted-foreground">
            Démo en lecture seule
            <br />
            Données fictives
          </p>
          <div className="flex items-center justify-between border-y border-border px-2 py-4">
            <span className="text-xs font-medium text-muted-foreground">
              Apparence
            </span>
            <ThemeModeSelector />
          </div>
        </>
      }
    >
      {children}
    </AppShellFrame>
  );
}
