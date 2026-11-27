'use client';

/**
 * @fileoverview Lightweight desktop navigation for protected app pages.
 */

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BriefcaseBusiness,
  CreditCard,
  LayoutDashboard,
  LifeBuoy,
  Settings,
  ShieldCheck,
} from 'lucide-react';

import {
  isAppNavigationItemActive,
  type AppNavigationItem,
} from '@/lib/constants/navigation';
import { cn } from '@/lib/utils';
import { APP_ROUTES } from '@/lib/constants/routes';

const NAVIGATION_ICONS = {
  [APP_ROUTES.accounts]: BriefcaseBusiness,
  [APP_ROUTES.admin]: ShieldCheck,
  [APP_ROUTES.dashboard]: LayoutDashboard,
  [APP_ROUTES.demo]: LayoutDashboard,
  [APP_ROUTES.demoAccounts]: BriefcaseBusiness,
  [APP_ROUTES.settings]: Settings,
  [APP_ROUTES.settingsBilling]: CreditCard,
  [APP_ROUTES.support]: LifeBuoy,
} as const;

type AppShellDesktopNavProps = {
  ariaLabel?: string;
  items: readonly AppNavigationItem[];
  layout?: 'horizontal' | 'vertical';
};

/**
 * Renders protected app desktop links without loading mobile drawer code.
 *
 * @param items Navigation items visible to the current user.
 * @returns Desktop navigation links with active-route styling.
 */
export function AppShellDesktopNav({
  ariaLabel = 'Navigation principale',
  items,
  layout = 'horizontal',
}: AppShellDesktopNavProps) {
  const pathname = usePathname();

  return (
    <nav
      className={cn(
        'hidden gap-2 min-[56rem]:flex',
        layout === 'vertical'
          ? 'w-full flex-col items-stretch'
          : 'items-center',
      )}
      aria-label={ariaLabel}
    >
      {items.map((item) => {
        const isActive = isAppNavigationItemActive(pathname, item);
        const Icon =
          NAVIGATION_ICONS[item.href as keyof typeof NAVIGATION_ICONS];

        return (
          <Link
            key={item.href}
            aria-current={isActive ? 'page' : undefined}
            href={item.href}
            className={cn(
              'inline-flex min-h-10 items-center gap-3 rounded-lg px-3.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30',
              layout === 'vertical' && 'w-full',
              isActive
                ? 'bg-app-accent-muted text-accent'
                : 'text-muted-foreground hover:bg-app-fill-hover hover:text-foreground',
            )}
          >
            {Icon ? (
              <Icon aria-hidden="true" className="size-4 shrink-0" />
            ) : null}
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
