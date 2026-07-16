'use client';

import {
  BriefcaseBusiness,
  CreditCard,
  LayoutDashboard,
  Menu,
  Settings,
  ShieldCheck,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';

import { PatrivizLogo } from '@/components/app/patriviz-logo';
import { BillingPlanBadge } from '@/components/app/billing-plan-badge';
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
import {
  APP_SHELL_COPY,
  isAppNavigationItemActive,
  type AppNavigationItem,
} from '@/lib/constants/navigation';
import { APP_ROUTES } from '@/lib/constants/routes';
import { USER_ROLES, USER_ROLE_LABELS } from '@/lib/constants/auth';
import type { BillingPlan } from '@/lib/billing/billing-plans';
import type { UserRole } from '@/lib/types/auth';
import { cn } from '@/lib/utils';

const navItemIcons = {
  [APP_ROUTES.dashboard]: LayoutDashboard,
  [APP_ROUTES.accounts]: BriefcaseBusiness,
  [APP_ROUTES.admin]: ShieldCheck,
} as const;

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

function getNavigationItemIcon(item: AppNavigationItem) {
  return navItemIcons[item.href as keyof typeof navItemIcons];
}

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
  const adminRoleLabel =
    role === USER_ROLES.owner
      ? USER_ROLE_LABELS[USER_ROLES.owner]
      : USER_ROLE_LABELS[USER_ROLES.admin];

  return (
    <div className={mobileMenuClassName ?? 'md:hidden'}>
      <Sheet open={open} onOpenChange={setOpen}>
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
              {APP_SHELL_COPY.mobileMenuDescription}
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
                    onClick={() => setOpen(false)}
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

              <MobileMenuLink
                endAdornment={
                  <BillingPlanBadge aria-hidden plan={billingPlan} />
                }
                href={APP_ROUTES.settingsBilling}
                icon={CreditCard}
                label={APP_SHELL_COPY.subscription}
                onNavigate={() => setOpen(false)}
              />
              <MobileMenuLink
                href={APP_ROUTES.settings}
                icon={Settings}
                label={APP_SHELL_COPY.settings}
                onNavigate={() => setOpen(false)}
              />
            </nav>

            <div className="space-y-4 border-t border-border pt-6">
              <div className="space-y-1">
                <p className="text-sm font-medium text-white">
                  {userName ?? 'Session active'}
                </p>
                <p className="text-sm text-muted-foreground">{userEmail}</p>
                {isAdmin ? (
                  <div className="pt-3">
                    <Badge variant="surface">
                      <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5" />
                      {adminRoleLabel}
                    </Badge>
                  </div>
                ) : null}
              </div>

              <div className="border-t border-border pt-4">
                <div className="space-y-2 rounded-xl">{signOutButton}</div>
              </div>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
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
  icon: typeof CreditCard;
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
