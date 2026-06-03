'use client';

/**
 * @fileoverview Protected app user dropdown with client-side sign-out.
 */

import { useState } from 'react';
import {
  ChevronDown,
  CreditCard,
  LogOut,
  MessageCircleQuestionMark,
  Settings,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import Link from 'next/link';
import { signOut } from 'next-auth/react';

import { BillingPlanBadge } from '@/components/app/billing-plan-badge';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { USER_ROLES, USER_ROLE_LABELS } from '@/lib/constants/auth';
import { APP_SHELL_COPY } from '@/lib/constants/navigation';
import { APP_ROUTES } from '@/lib/constants/routes';
import type { BillingPlan } from '@/lib/billing/billing-plans';
import type { UserRole } from '@/lib/types/auth';

type AppUserMenuClientProps = {
  billingPlan: BillingPlan;
  isAdmin: boolean;
  role: UserRole;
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
  isAdmin,
  role,
  userEmail,
  userName,
}: AppUserMenuClientProps) {
  const [isSigningOut, setIsSigningOut] = useState(false);
  const adminRoleLabel =
    role === USER_ROLES.owner
      ? USER_ROLE_LABELS[USER_ROLES.owner]
      : USER_ROLE_LABELS[USER_ROLES.admin];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={APP_SHELL_COPY.openUserMenu}
        className="inline-flex h-11 max-w-[18rem] items-center gap-3 rounded-xl border border-transparent px-3 text-left text-white transition-colors hover:bg-white/8 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20"
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-input bg-secondary text-zinc-300">
          <UserRound aria-hidden="true" className="h-4 w-4" />
        </span>
        <span className="min-w-0 flex-1 truncate text-sm font-medium">
          {userName ?? 'Session active'}
        </span>
        <ChevronDown
          aria-hidden="true"
          className="h-4 w-4 shrink-0 text-zinc-400"
        />
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-72 min-w-72 p-0">
        <div className="px-4 py-3">
          <p className="text-sm font-medium text-white">
            {userName ?? 'Session active'}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">{userEmail}</p>
          {isAdmin ? (
            <div className="mt-3">
              <Badge variant="surface">
                <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5" />
                {adminRoleLabel}
              </Badge>
            </div>
          ) : null}
        </div>

        <DropdownMenuSeparator className="mx-0 my-0" />

        <div className="p-1">
          <DropdownMenuItem
            className="w-full"
            render={<Link href={APP_ROUTES.settingsBilling} />}
          >
            <CreditCard aria-hidden="true" className="h-4 w-4" />
            <span>{APP_SHELL_COPY.subscription}</span>
            <BillingPlanBadge
              aria-hidden
              className="ml-auto"
              plan={billingPlan}
            />
          </DropdownMenuItem>
          <DropdownMenuItem render={<Link href={APP_ROUTES.settings} />}>
            <Settings aria-hidden="true" className="h-4 w-4" />
            <span>{APP_SHELL_COPY.settings}</span>
          </DropdownMenuItem>
          <DropdownMenuItem render={<Link href={APP_ROUTES.support} />}>
            <MessageCircleQuestionMark aria-hidden="true" className="h-4 w-4" />
            <span>Support</span>
          </DropdownMenuItem>

          <DropdownMenuSeparator />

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
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
