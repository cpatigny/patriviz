'use client';

/**
 * @fileoverview Protected app user dropdown with client-side sign-out.
 */

import { useState } from 'react';
import { LogOut } from 'lucide-react';
import { signOut } from 'next-auth/react';

import { AppUserMenuContent } from '@/components/app/app-user-menu-content';
import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { APP_SHELL_COPY } from '@/lib/constants/navigation';
import { APP_ROUTES } from '@/lib/constants/routes';
import type { BillingPlan } from '@/lib/billing/billing-plans';
import type { UserRole } from '@/lib/types/auth';

type AppUserMenuClientProps = {
  billingPlan: BillingPlan;
  contentSide?: 'bottom' | 'right';
  isAdmin: boolean;
  role: UserRole;
  showAccountLinks?: boolean;
  userEmail: string;
  userName: string | null;
};

/**
 * Renders the protected app desktop user dropdown.
 *
 * @param props Current user display data.
 * @returns User dropdown menu with settings, support, and sign-out actions.
 */
export function AppUserMenuClient({
  billingPlan,
  contentSide = 'bottom',
  isAdmin,
  role,
  showAccountLinks = true,
  userEmail,
  userName,
}: AppUserMenuClientProps) {
  const [isSigningOut, setIsSigningOut] = useState(false);

  return (
    <AppUserMenuContent
      billingPlan={billingPlan}
      contentSide={contentSide}
      isAdmin={isAdmin}
      role={role}
      signOutAction={
        <DropdownMenuItem
          closeOnClick={false}
          disabled={isSigningOut}
          nativeButton
          render={<button type="button" />}
          className="w-full"
          onClick={() => {
            setIsSigningOut(true);
            void signOut({ redirectTo: APP_ROUTES.home });
          }}
        >
          <LogOut aria-hidden="true" className="h-4 w-4" />
          <span>{APP_SHELL_COPY.signOut}</span>
        </DropdownMenuItem>
      }
      showAccountLinks={showAccountLinks}
      userEmail={userEmail}
      userName={userName}
    />
  );
}
