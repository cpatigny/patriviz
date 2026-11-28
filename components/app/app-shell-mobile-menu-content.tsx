'use client';

/**
 * @fileoverview Shared protected-app mobile navigation drawer content.
 */

import type { ComponentType, ReactNode } from 'react';
import {
  BriefcaseBusiness,
  LayoutDashboard,
  Menu,
  Settings,
  ShieldCheck,
} from 'lucide-react';
import Link from 'next/link';

import { PatrivizLogo } from '@/components/app/patriviz-logo';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import type { BillingPlan } from '@/lib/billing/billing-plans';
import { USER_ROLES, USER_ROLE_LABELS } from '@/lib/constants/auth';
import {
  APP_SHELL_COPY,
  isAppNavigationItemActive,
  type AppNavigationItem,
} from '@/lib/constants/navigation';
import { APP_ROUTES } from '@/lib/constants/routes';
import type { UserRole } from '@/lib/types/auth';
import { cn } from '@/lib/utils';

const navItemIcons = {
  [APP_ROUTES.dashboard]: LayoutDashboard,
  [APP_ROUTES.demo]: LayoutDashboard,
  [APP_ROUTES.demoAccounts]: BriefcaseBusiness,
  [APP_ROUTES.accounts]: BriefcaseBusiness,
  [APP_ROUTES.admin]: ShieldCheck,
} as const;

type MobileNavigationIcon = ComponentType<{
  'aria-hidden'?: 'true';
  className?: string;
}>;

type AppShellMobileMenuContentProps = {
  billingPlan: BillingPlan;
  className?: string | undefined;
  isAdmin: boolean;
  items: readonly AppNavigationItem[];
  onOpenChange: (open: boolean) => void;
  open: boolean;
  pathname: string | null;
  role: UserRole;
  signOutAction: ReactNode;
  userEmail: string;
  userName: string | null;
  demo?: boolean;
};

/**
 * Renders the shared mobile drawer for protected app navigation.
 *
 * @param props Current navigation, user, and drawer state.
 * @returns Mobile menu trigger and sheet content.
 */
export function AppShellMobileMenuContent({
  className,
  demo = false,
  isAdmin,
  items,
  onOpenChange,
  open,
  pathname,
  role,
  signOutAction,
  userEmail,
  userName,
}: AppShellMobileMenuContentProps) {
  const adminRoleLabel =
    role === USER_ROLES.owner
      ? USER_ROLE_LABELS[USER_ROLES.owner]
      : USER_ROLE_LABELS[USER_ROLES.admin];

  return (
    <div className={className}>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetTrigger
          render={
            <Button
              variant="ghost"
              size="icon-lg"
              aria-label={APP_SHELL_COPY.openMenu}
              className="text-zinc-200 hover:bg-white/8 hover:text-white"
            >
              <Menu aria-hidden="true" />
            </Button>
          }
        />
        <SheetContent side="left">
          <SheetHeader>
            <PatrivizLogo size="sm" />
            <SheetTitle className="text-2xl font-semibold tracking-tight text-white">
              {APP_SHELL_COPY.navigationTitle}
            </SheetTitle>
            <SheetDescription className="text-sm leading-7 text-muted-foreground">
              {demo
                ? 'Explorez les comptes et le tableau de bord fictifs.'
                : APP_SHELL_COPY.mobileMenuDescription}
            </SheetDescription>
          </SheetHeader>

          <div className="mt-8 space-y-6">
            <nav className="space-y-2" aria-label="Navigation mobile">
              {items.map((item) => {
                const isActive = isAppNavigationItemActive(pathname, item);
                const Icon = getNavigationItemIcon(item);

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => onOpenChange(false)}
                    className={cn(
                      'flex min-h-12 items-center gap-3 rounded-xl px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20',
                      isActive
                        ? 'bg-muted/90 text-accent'
                        : 'text-zinc-300 hover:bg-white/8 hover:text-white',
                    )}
                  >
                    <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}

              {demo ? null : (
                <MobileMenuLink
                  href={APP_ROUTES.settings}
                  icon={Settings}
                  label={APP_SHELL_COPY.settings}
                  onNavigate={() => onOpenChange(false)}
                />
              )}
            </nav>

            {demo ? (
              <p className="border-t border-border pt-6 text-sm text-muted-foreground">
                Démonstration en lecture seule · Données fictives
              </p>
            ) : (
              <div className="space-y-4 border-t border-border pt-6">
                <div className="space-y-1">
                  <p className="text-sm font-medium text-white">
                    {userName ?? 'Session active'}
                  </p>
                  <p className="text-sm text-muted-foreground">{userEmail}</p>
                  {isAdmin ? (
                    <div className="pt-3">
                      <Badge variant="surface">
                        <ShieldCheck
                          aria-hidden="true"
                          className="h-3.5 w-3.5"
                        />
                        {adminRoleLabel}
                      </Badge>
                    </div>
                  ) : null}
                </div>

                <div className="border-t border-border pt-4">
                  <div className="space-y-2 rounded-xl">{signOutAction}</div>
                </div>
              </div>
            )}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

function getNavigationItemIcon(item: AppNavigationItem) {
  return navItemIcons[item.href as keyof typeof navItemIcons];
}

function MobileMenuLink({
  endAdornment,
  href,
  icon: Icon,
  label,
  onNavigate,
}: {
  endAdornment?: ReactNode;
  href: string;
  icon: MobileNavigationIcon;
  label: string;
  onNavigate: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onNavigate}
      className="flex min-h-12 items-center gap-3 rounded-xl px-4 text-sm font-medium text-zinc-300 transition-colors hover:bg-white/8 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20"
    >
      <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
      <span>{label}</span>
      {endAdornment ? (
        <span className="ml-auto shrink-0">{endAdornment}</span>
      ) : null}
    </Link>
  );
}
