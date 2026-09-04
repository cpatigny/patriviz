import { AppShellNav } from '@/components/app/app-shell-nav';
import { AppUserMenu } from '@/components/app/app-user-menu';
import { ThemeModeSelector } from '@/components/app/theme-mode-selector';
import { SignOutClientButton } from '@/components/auth/sign-out-client-button';
import { SignOutMenuItem } from '@/components/auth/sign-out-menu-item';
import type { PublicHeaderSessionUser } from '@/lib/auth/public-header-session';
import { APP_NAVIGATION_ITEMS } from '@/lib/constants/navigation';

type AuthenticatedPublicHeaderMenuProps = {
  user: PublicHeaderSessionUser;
};

/**
 * Authenticated navigation injected into public pages when a signed-in user
 * visits marketing, support, legal, or SEO surfaces.
 *
 * @param user Authenticated app shell user used to scope navigation and menus.
 * @returns The protected-app navigation and account controls.
 */
export function AuthenticatedPublicHeaderMenu({
  user,
}: AuthenticatedPublicHeaderMenuProps) {
  const navigationItems = APP_NAVIGATION_ITEMS.filter(
    (item) => !item.requiresAdmin || user.isAdmin,
  );

  return (
    <>
      <div className="hidden flex-1 justify-center 2xl:flex">
        <AppShellNav
          billingPlan={user.billingPlan}
          isAdmin={user.isAdmin}
          mode="desktop"
          items={navigationItems}
          role={user.role}
          signOutButton={<SignOutMenuItem />}
          userEmail={user.email}
          userName={user.name}
        />
      </div>

      <div className="col-start-1 row-start-1 flex items-center justify-start 2xl:hidden">
        <AppShellNav
          billingPlan={user.billingPlan}
          isAdmin={user.isAdmin}
          mode="mobile"
          mobileMenuClassName="2xl:hidden"
          items={navigationItems}
          role={user.role}
          signOutButton={
            <SignOutClientButton className="min-h-12 w-full justify-start rounded-xl px-4 text-zinc-300 hover:bg-white/8 hover:text-white" />
          }
          userEmail={user.email}
          userName={user.name}
        />
      </div>
      <div className="col-start-3 row-start-1 flex items-center justify-end 2xl:hidden">
        <ThemeModeSelector />
      </div>
      <div className="hidden items-center justify-end gap-3 2xl:ml-auto 2xl:flex">
        <ThemeModeSelector />
        <div className="hidden 2xl:flex">
          <AppUserMenu
            billingPlan={user.billingPlan}
            isAdmin={user.isAdmin}
            role={user.role}
            signOutButton={<SignOutMenuItem />}
            userEmail={user.email}
            userName={user.name}
          />
        </div>
      </div>
    </>
  );
}
