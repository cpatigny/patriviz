'use client';

import type { ReactNode } from 'react';

import { AppUserMenuContent } from '@/components/app/app-user-menu-content';
import type { BillingPlan } from '@/lib/billing/billing-plans';
import type { UserRole } from '@/lib/types/auth';

type AppUserMenuProps = {
  billingPlan: BillingPlan;
  isAdmin: boolean;
  role: UserRole;
  signOutButton: ReactNode;
  userEmail: string;
  userName: string | null;
};

/**
 * Shared desktop user menu for protected app surfaces.
 */
export function AppUserMenu({
  billingPlan,
  isAdmin,
  role,
  signOutButton,
  userEmail,
  userName,
}: AppUserMenuProps) {
  return (
    <AppUserMenuContent
      billingPlan={billingPlan}
      isAdmin={isAdmin}
      role={role}
      signOutAction={signOutButton}
      userEmail={userEmail}
      userName={userName}
    />
  );
}
