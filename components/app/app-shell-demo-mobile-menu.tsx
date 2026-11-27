'use client';

import { usePathname } from 'next/navigation';
import { useState } from 'react';

import { USER_ROLES } from '@/lib/constants/auth';
import { DEMO_NAVIGATION_ITEMS } from '@/lib/constants/navigation';

import { AppShellMobileMenuContent } from './app-shell-mobile-menu-content';

/** Uses the app's mobile drawer with only public fictional routes. */
export function AppShellDemoMobileMenu() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  return (
    <AppShellMobileMenuContent
      billingPlan="PRO"
      demo
      isAdmin={false}
      items={DEMO_NAVIGATION_ITEMS}
      onOpenChange={setOpen}
      open={open}
      pathname={pathname}
      role={USER_ROLES.user}
      signOutAction={null}
      userEmail=""
      userName={null}
    />
  );
}
