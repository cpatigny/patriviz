'use client';

/**
 * @fileoverview Deferred app theme selector bundle boundary.
 */

import dynamic from 'next/dynamic';

import { Button } from '@/components/ui/button';
import { APP_SHELL_COPY } from '@/lib/constants/navigation';
import { cn } from '@/lib/utils';

import type { ThemeModeSelectorClientProps } from './theme-mode-selector-client';

const DeferredThemeModeSelector = dynamic(
  () =>
    import('./theme-mode-selector-client').then(
      (module) => module.ThemeModeSelectorClient,
    ),
  {
    loading: () => <ThemeModeSelectorLoading />,
    ssr: false,
  },
);

/**
 * Defers the theme dropdown internals from protected app first-load bundles.
 *
 * @param props Theme selector placement props.
 * @returns Deferred theme mode selector.
 */
export function ThemeModeSelector(props: ThemeModeSelectorClientProps) {
  return <DeferredThemeModeSelector {...props} />;
}

function ThemeModeSelectorLoading({
  className,
}: Pick<ThemeModeSelectorClientProps, 'className'>) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-lg"
      aria-label={APP_SHELL_COPY.themeButtonLabel}
      disabled
      className={cn(
        'relative border border-border bg-background/70 text-foreground',
        className,
      )}
    >
      <span aria-hidden="true" className="h-[1.2rem] w-[1.2rem]" />
      <span className="sr-only">{APP_SHELL_COPY.themeButtonLabel}</span>
    </Button>
  );
}
