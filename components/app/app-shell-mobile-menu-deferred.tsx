'use client';

/**
 * @fileoverview Deferred protected app mobile menu bundle boundary.
 */

import dynamic from 'next/dynamic';

import { APP_SHELL_COPY } from '@/lib/constants/navigation';

import type { AppShellMobileMenuClient } from './app-shell-mobile-menu-client';

const DeferredAppShellMobileMenu = dynamic(
  () =>
    import('./app-shell-mobile-menu-client').then(
      (module) => module.AppShellMobileMenuClient,
    ),
  {
    loading: () => (
      <button
        type="button"
        disabled
        aria-label={APP_SHELL_COPY.openMenu}
        className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-zinc-500 min-[56rem]:hidden"
      />
    ),
    ssr: false,
  },
);

type AppShellMobileMenuDeferredProps = Parameters<
  typeof AppShellMobileMenuClient
>[0];

/**
 * Defers mobile drawer code from protected app first-load bundles.
 *
 * @param props Current user and navigation data.
 * @returns Deferred mobile drawer trigger.
 */
export function AppShellMobileMenuDeferred(
  props: AppShellMobileMenuDeferredProps,
) {
  return <DeferredAppShellMobileMenu {...props} />;
}
