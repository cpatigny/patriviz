'use client';

import { House } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { APP_ROUTES } from '@/lib/constants/routes';
import { cn } from '@/lib/utils';

import type { PublicHeaderLink } from './public-header-links';

type PublicHeaderDesktopNavigationProps = {
  links: readonly PublicHeaderLink[];
};

/**
 * Centered desktop navigation for unauthenticated public pages.
 *
 * @param links Page-level links shown next to the home link.
 * @returns Desktop public page navigation with active home state.
 */
export function PublicHeaderDesktopNavigation({
  links,
}: PublicHeaderDesktopNavigationProps) {
  const pathname = usePathname();
  const currentPathname = pathname ?? APP_ROUTES.home;
  const desktopLinks = links.filter(
    (link) => link.kind !== 'support' && link.desktop !== false,
  );
  const navigationLinks = [
    {
      href: APP_ROUTES.home,
      label: 'Accueil',
      kind: 'home',
    },
    ...desktopLinks,
  ] as const;

  return (
    <nav
      aria-label="Navigation des pages publiques"
      className="hidden items-center justify-center gap-2 md:flex"
    >
      {navigationLinks.map((link) => {
        const isActive =
          link.href === APP_ROUTES.home && currentPathname === APP_ROUTES.home;

        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={isActive ? 'page' : undefined}
            className={cn(
              'inline-flex h-10 items-center gap-2 rounded-xl px-3.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20',
              isActive
                ? 'bg-accent/4 text-accent'
                : 'text-zinc-300 hover:bg-white/8 hover:text-white',
            )}
          >
            {link.kind === 'home' ? (
              <House aria-hidden="true" className="h-4 w-4" />
            ) : null}
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
