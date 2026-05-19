import type { ReactNode } from 'react';
import Link from 'next/link';

import { PatrivizLogo } from '@/components/app/patriviz-logo';
import { AppUserMenu } from '@/components/app/app-user-menu';
import { AppShellNav } from '@/components/app/app-shell-nav';
import { SignOutButton } from '@/components/auth/sign-out-button';
import { SignOutMenuItem } from '@/components/auth/sign-out-menu-item';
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
        <div className="mx-auto flex w-full max-w-7xl items-center gap-4 px-4 py-4 sm:px-6 lg:px-10">
          <div className="flex items-center gap-3 md:hidden">
            <AppShellNav
              isAdmin={user.isAdmin}
              mode="mobile"
              items={navigationItems}
              role={user.role}
              signOutButton={
                <SignOutButton
                  kind="minimal"
                  className="min-h-12 w-full justify-start rounded-xl px-4 text-zinc-300 hover:bg-white/8 hover:text-white"
                />
              }
              userEmail={user.email}
              userName={user.name}
            />
            <Link
              href={APP_ROUTES.dashboard}
              className="shrink-0 transition-colors hover:text-zinc-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20"
            >
              <PatrivizLogo />
            </Link>
          </div>

          <Link
            href={APP_ROUTES.dashboard}
            className="hidden shrink-0 transition-colors hover:text-zinc-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20 md:block"
          >
            <PatrivizLogo />
          </Link>

          <div className="hidden flex-1 justify-center md:flex">
            <AppShellNav
              isAdmin={user.isAdmin}
              mode="desktop"
              items={navigationItems}
              role={user.role}
              signOutButton={
                <SignOutButton
                  kind="minimal"
                  className="w-full justify-start rounded-xl px-0 text-zinc-300 hover:bg-transparent hover:text-white"
                />
              }
              userEmail={user.email}
              userName={user.name}
            />
          </div>

          <div className="ml-auto hidden items-center justify-end gap-3 md:flex">
            <AppUserMenu
              isAdmin={user.isAdmin}
              role={user.role}
              signOutButton={<SignOutMenuItem />}
              userEmail={user.email}
              userName={user.name}
            />
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>
    </div>
  );
}
