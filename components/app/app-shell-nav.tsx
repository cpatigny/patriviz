'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';

import { AppShellMobileMenuContent } from '@/components/app/app-shell-mobile-menu-content';
import {
  isAppNavigationItemActive,
  type AppNavigationItem,
} from '@/lib/constants/navigation';
import type { BillingPlan } from '@/lib/billing/billing-plans';
import type { UserRole } from '@/lib/types/auth';
import { cn } from '@/lib/utils';

type AppShellNavProps = {
  billingPlan: BillingPlan;
  isAdmin: boolean;
  mode?: 'all' | 'desktop' | 'mobile';
  mobileMenuClassName?: string;
  items: readonly AppNavigationItem[];
  role: UserRole;
  signOutButton: ReactNode;
  userEmail: string;
  userName: string | null;
};

function AppShellDesktopLinks({
  items,
  pathname,
}: Pick<AppShellNavProps, 'items'> & { pathname: string | null }) {
  return (
    <nav
      className="hidden items-center gap-2 md:flex"
      aria-label="Navigation principale"
    >
      {items.map((item) => {
        const isActive = isAppNavigationItemActive(pathname, item);

        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              'inline-flex h-10 items-center rounded-xl px-3.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20',
              isActive
                ? 'bg-accent/4 text-accent'
                : 'text-zinc-300 hover:bg-white/8 hover:text-white',
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

function AppShellMobileMenu({
  billingPlan,
  isAdmin,
  items,
  mobileMenuClassName,
  pathname,
  role,
  signOutButton,
  userEmail,
  userName,
}: AppShellNavProps & { pathname: string | null }) {
  const [open, setOpen] = useState(false);

  return (
    <AppShellMobileMenuContent
      billingPlan={billingPlan}
      className={mobileMenuClassName ?? 'md:hidden'}
      isAdmin={isAdmin}
      items={items}
      onOpenChange={setOpen}
      open={open}
      pathname={pathname}
      role={role}
      signOutAction={signOutButton}
      userEmail={userEmail}
      userName={userName}
    />
  );
}

/**
 * Shared protected-app navigation rendered on desktop and mobile.
 */
export function AppShellNav(props: AppShellNavProps) {
  const pathname = usePathname();

  if (props.mode === 'desktop') {
    return <AppShellDesktopLinks items={props.items} pathname={pathname} />;
  }

  if (props.mode === 'mobile') {
    return <AppShellMobileMenu {...props} pathname={pathname} />;
  }

  return (
    <>
      <AppShellDesktopLinks items={props.items} pathname={pathname} />
      <AppShellMobileMenu {...props} pathname={pathname} />
    </>
  );
}
