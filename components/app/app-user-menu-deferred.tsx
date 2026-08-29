'use client';

/**
 * @fileoverview Deferred protected app user menu bundle boundary.
 */

import dynamic from 'next/dynamic';

import { APP_SHELL_COPY } from '@/lib/constants/navigation';

import type { AppUserMenuClient } from './app-user-menu-client';

const DeferredAppUserMenu = dynamic(
  () =>
    import('./app-user-menu-client').then((module) => module.AppUserMenuClient),
  {
    loading: () => (
      <button
        type="button"
        disabled
        aria-label={APP_SHELL_COPY.openUserMenu}
        className="inline-flex h-11 w-full items-center justify-center rounded-xl border border-transparent text-muted-foreground"
      />
    ),
    ssr: false,
  },
);

type AppUserMenuDeferredProps = Parameters<typeof AppUserMenuClient>[0];

/**
 * Defers desktop dropdown code from protected app first-load bundles.
 *
 * @param props Current user display data.
 * @returns Deferred user dropdown trigger.
 */
export function AppUserMenuDeferred(props: AppUserMenuDeferredProps) {
  return <DeferredAppUserMenu {...props} />;
}
