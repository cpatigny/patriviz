'use client';

/**
 * @fileoverview Shared protected-app desktop user menu content.
 */

import type { ReactNode } from 'react';
import {
  ChevronDown,
  CreditCard,
  MessageCircleQuestionMark,
  Settings,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import Link from 'next/link';

import { BillingPlanBadge } from '@/components/app/billing-plan-badge';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { BillingPlan } from '@/lib/billing/billing-plans';
import { USER_ROLES, USER_ROLE_LABELS } from '@/lib/constants/auth';
import { APP_SHELL_COPY } from '@/lib/constants/navigation';
import { APP_ROUTES } from '@/lib/constants/routes';
import type { UserRole } from '@/lib/types/auth';

type AppUserMenuContentProps = {
  billingPlan: BillingPlan;
  contentSide?: 'bottom' | 'right';
  isAdmin: boolean;
  role: UserRole;
  signOutAction: ReactNode;
  showAccountLinks?: boolean;
  userEmail: string;
  userName: string | null;
};

/**
 * Renders the shared protected-app desktop user dropdown surface.
 *
 * @param props Current user, plan, and sign-out action content.
 * @returns User dropdown menu with shared account links.
 */
export function AppUserMenuContent({
  billingPlan,
  contentSide = 'bottom',
  isAdmin,
  role,
  signOutAction,
  showAccountLinks = true,
  userEmail,
  userName,
}: AppUserMenuContentProps) {
  const adminRoleLabel =
    role === USER_ROLES.owner
      ? USER_ROLE_LABELS[USER_ROLES.owner]
      : USER_ROLE_LABELS[USER_ROLES.admin];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={APP_SHELL_COPY.openUserMenu}
        className="inline-flex h-11 w-full max-w-[18rem] items-center gap-3 rounded-xl border border-transparent px-3 text-left text-foreground transition-colors hover:bg-app-fill-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30"
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-input bg-secondary text-muted-foreground">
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

      <DropdownMenuContent
        align="end"
        className="w-72 min-w-72 p-0"
        side={contentSide}
        sideOffset={12}
      >
        <div className="px-4 py-3">
          <p className="text-sm font-medium text-foreground">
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

        <div className="p-1">
          {showAccountLinks ? (
            <>
              <DropdownMenuSeparator className="mx-0 mb-1 mt-0" />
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
                <MessageCircleQuestionMark
                  aria-hidden="true"
                  className="h-4 w-4"
                />
                <span>Support</span>
              </DropdownMenuItem>
            </>
          ) : null}

          <DropdownMenuSeparator className="mt-1" />

          {signOutAction}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
