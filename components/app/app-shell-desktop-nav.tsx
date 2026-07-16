'use client';

/**
 * @fileoverview Lightweight desktop navigation for protected app pages.
 */

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import {
  isAppNavigationItemActive,
  type AppNavigationItem,
} from '@/lib/constants/navigation';
import { cn } from '@/lib/utils';

type AppShellDesktopNavProps = {
  items: readonly AppNavigationItem[];
};

/**
 * Renders protected app desktop links without loading mobile drawer code.
 *
 * @param items Navigation items visible to the current user.
 * @returns Desktop navigation links with active-route styling.
 */
export function AppShellDesktopNav({ items }: AppShellDesktopNavProps) {
  const pathname = usePathname();

  return (
    <nav
      className="hidden items-center gap-2 min-[56rem]:flex"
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
