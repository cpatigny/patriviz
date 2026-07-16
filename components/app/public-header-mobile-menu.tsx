'use client';

import { House, Menu, MessageCircleQuestionMark } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';

import { PatrivizLogo } from '@/components/app/patriviz-logo';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { APP_ROUTES } from '@/lib/constants/routes';
import { cn } from '@/lib/utils';

import type { PublicHeaderLink } from './public-header-links';

type PublicHeaderMobileMenuProps = {
  authCta?: ReactNode;
  links: readonly PublicHeaderLink[];
};

/**
 * Mobile drawer for unauthenticated public navigation.
 *
 * @param authCta Optional sign-in control shown in the drawer.
 * @param links Public links shown in the drawer.
 * @returns A mobile menu trigger and drawer using the shared sheet primitive.
 */
export function PublicHeaderMobileMenu({
  authCta,
  links,
}: PublicHeaderMobileMenuProps) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const currentPathname = pathname ?? APP_ROUTES.home;
  const menuLinks = [
    {
      href: APP_ROUTES.home,
      label: 'Accueil',
      kind: 'home',
    },
    ...links,
  ] as const;

  return (
    <div className="2xl:hidden">
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger
          render={
            <Button
              variant="ghost"
              size="icon-lg"
              aria-label="Ouvrir le menu public"
              className="text-zinc-200 hover:bg-white/8 hover:text-white"
            >
              <Menu aria-hidden="true" />
            </Button>
          }
        />
        <SheetContent side="right">
          <SheetHeader>
            <PatrivizLogo size="sm" />
            <SheetTitle className="text-2xl font-semibold tracking-tight text-white">
              Navigation
            </SheetTitle>
            <SheetDescription className="text-sm leading-7 text-muted-foreground">
              Accédez aux pages publiques de Patriviz.
            </SheetDescription>
          </SheetHeader>

          <div className="mt-8 space-y-6">
            <nav className="space-y-2" aria-label="Navigation publique">
              {menuLinks.map((link) => {
                const isActive =
                  link.href === APP_ROUTES.home &&
                  currentPathname === APP_ROUTES.home;
                const Icon =
                  link.kind === 'home'
                    ? House
                    : link.kind === 'support'
                      ? MessageCircleQuestionMark
                      : null;

                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setOpen(false)}
                    aria-current={isActive ? 'page' : undefined}
                    className={cn(
                      'flex min-h-12 items-center gap-3 rounded-xl px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20',
                      isActive
                        ? 'bg-muted/90 text-accent'
                        : 'text-zinc-300 hover:bg-white/8 hover:text-white',
                    )}
                  >
                    {Icon ? (
                      <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
                    ) : null}
                    <span>{link.label}</span>
                  </Link>
                );
              })}
            </nav>

            <div className="border-t border-border pt-4">
              {authCta ?? (
                <Link
                  href={APP_ROUTES.login}
                  onClick={() => setOpen(false)}
                  className="flex min-h-12 items-center rounded-xl px-4 text-sm font-medium text-zinc-300 transition-colors hover:bg-white/8 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20"
                >
                  Commencer gratuitement
                </Link>
              )}
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
