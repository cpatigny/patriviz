'use client';

/**
 * @fileoverview Client dropdown implementation for switching the app theme.
 */

import { Moon, Sun } from 'lucide-react';
import { useTheme } from 'next-themes';
import { useSyncExternalStore } from 'react';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { APP_SHELL_COPY } from '@/lib/constants/navigation';
import { cn } from '@/lib/utils';

const THEME_MODES = [
  {
    label: 'Clair',
    value: 'light',
  },
  {
    label: 'Sombre',
    value: 'dark',
  },
  {
    label: 'Système',
    value: 'system',
  },
] as const;

const subscribeToHydration = () => () => undefined;
const getClientHydrationSnapshot = () => true;
const getServerHydrationSnapshot = () => false;

export type ThemeModeSelectorClientProps = {
  align?: 'start' | 'center' | 'end';
  className?: string;
};

/**
 * Header button using the shared mode-toggle pattern with animated sun/moon
 * icons and menu actions for light, dark, and system preferences.
 *
 * @param align Preferred dropdown alignment relative to the button.
 * @param className Optional button classes for header-specific placement.
 * @returns An accessible theme mode selector.
 */
export function ThemeModeSelectorClient({
  align = 'end',
  className,
}: ThemeModeSelectorClientProps) {
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(
    subscribeToHydration,
    getClientHydrationSnapshot,
    getServerHydrationSnapshot,
  );
  const isDarkTheme = mounted && resolvedTheme === 'dark';

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-lg"
            aria-label={APP_SHELL_COPY.themeButtonLabel}
            disabled={!mounted}
            className={cn(
              'relative border border-border bg-background/70 text-foreground hover:bg-muted hover:text-foreground',
              !mounted ? 'pointer-events-none' : undefined,
              className,
            )}
          >
            {mounted ? (
              <>
                <Sun
                  aria-hidden="true"
                  className={cn(
                    'h-[1.2rem] w-[1.2rem] transition-transform',
                    isDarkTheme ? '-rotate-90 scale-0' : 'rotate-0 scale-100',
                  )}
                />
                <Moon
                  aria-hidden="true"
                  className={cn(
                    'absolute h-[1.2rem] w-[1.2rem] transition-transform',
                    isDarkTheme ? 'rotate-0 scale-100' : 'rotate-90 scale-0',
                  )}
                />
              </>
            ) : (
              <span aria-hidden="true" className="h-[1.2rem] w-[1.2rem]" />
            )}
            <span className="sr-only">{APP_SHELL_COPY.themeButtonLabel}</span>
          </Button>
        }
      />
      <DropdownMenuContent align={align} className="w-36 min-w-36">
        {THEME_MODES.map((item) => (
          <DropdownMenuItem
            key={item.value}
            onClick={() => setTheme(item.value)}
          >
            {item.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
