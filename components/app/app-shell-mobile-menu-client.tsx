'use client';

/**
 * @fileoverview Protected app mobile drawer loaded outside the critical shell.
 */

import { LogOut } from 'lucide-react';
import { signOut } from 'next-auth/react';
import { usePathname } from 'next/navigation';
import { useState } from 'react';

import { AppShellMobileMenuContent } from '@/components/app/app-shell-mobile-menu-content';
import { Button } from '@/components/ui/button';
import type { BillingPlan } from '@/lib/billing/billing-plans';
import {
  APP_SHELL_COPY,
  type AppNavigationItem,
} from '@/lib/constants/navigation';
import { APP_ROUTES } from '@/lib/constants/routes';
import type { UserRole } from '@/lib/types/auth';

type AppShellMobileMenuClientProps = {
  billingPlan: BillingPlan;
  isAdmin: boolean;
  items: readonly AppNavigationItem[];
  role: UserRole;
  userEmail: string;
  userName: string | null;
};

/**
 * Renders the protected app mobile menu drawer.
 *
 * @param props Current user and navigation data.
 * @returns Mobile menu trigger and drawer content.
 */
export function AppShellMobileMenuClient({
  billingPlan,
  isAdmin,
  items,
  role,
  userEmail,
  userName,
}: AppShellMobileMenuClientProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <AppShellMobileMenuContent
      billingPlan={billingPlan}
      className="min-[56rem]:hidden"
      isAdmin={isAdmin}
      items={items}
      onOpenChange={setOpen}
      open={open}
      pathname={pathname}
      role={role}
      signOutAction={
        <Button
          type="button"
          variant="ghost"
          className="min-h-12 w-full justify-start rounded-xl px-4 text-zinc-300 hover:bg-white/8 hover:text-white"
          onClick={() => {
            void signOut({ redirectTo: APP_ROUTES.home });
          }}
        >
          <LogOut aria-hidden="true" />
          <span>{APP_SHELL_COPY.signOut}</span>
        </Button>
      }
      userEmail={userEmail}
      userName={userName}
    />
  );
}
