import type { ReactNode } from 'react';
import Link from 'next/link';

import type { AppNavigationItem } from '@/lib/constants/navigation';

import { AppShellDesktopNav } from './app-shell-desktop-nav';
import { PatrivizLogo } from './patriviz-logo';
import { ThemeModeSelector } from './theme-mode-selector';

type AppShellFrameProps = {
  children: ReactNode;
  homeHref: string;
  mobileMenu: ReactNode;
  navigationItems: readonly AppNavigationItem[];
  sidebarFooter: ReactNode;
};

/** Shared visual frame for the private app and its fictional public demo. */
export function AppShellFrame({
  children,
  homeHref,
  mobileMenu,
  navigationItems,
  sidebarFooter,
}: AppShellFrameProps) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-background/85 backdrop-blur min-[56rem]:hidden">
        <div className="mx-auto grid min-h-16 w-full grid-cols-[2.75rem_minmax(0,1fr)_2.75rem] items-center gap-3 px-4 py-3 sm:px-6">
          <div className="col-start-1 row-start-1 flex items-center justify-start min-[56rem]:hidden">
            {mobileMenu}
            <Link
              href={homeHref}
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
          href={homeHref}
          className="inline-flex w-fit rounded-xl px-2 py-1 transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30"
        >
          <PatrivizLogo />
        </Link>
        <div className="mt-8 flex-1">
          <AppShellDesktopNav items={navigationItems} layout="vertical" />
        </div>
        <div className="mt-6 space-y-4 border-t border-border pt-4">
          {sidebarFooter}
        </div>
      </aside>

      <main className="flex-1 min-[56rem]:pl-64">{children}</main>
    </div>
  );
}
