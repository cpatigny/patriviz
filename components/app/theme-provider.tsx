'use client';

import { ThemeProvider as NextThemeProvider } from 'next-themes';
import type { ReactNode } from 'react';

type ThemeProviderProps = {
  children: ReactNode;
  nonce?: string | undefined;
};

export const THEME_CLASS_VALUES = {
  dark: 'theme-dark',
  legacyDark: 'dark',
  light: 'light',
} as const;

/**
 * Provides the app-wide color theme contract with system preference as the
 * default. Dark maps to an inert class so the historical root-based dark
 * styling remains unchanged instead of activating Tailwind dark variants.
 *
 * @param children Application content that can consume the theme context.
 * @param nonce Content Security Policy nonce for the next-themes inline
 * bootstrap script.
 * @returns A configured next-themes provider.
 */
export function ThemeProvider({ children, nonce }: ThemeProviderProps) {
  return (
    <NextThemeProvider
      attribute="class"
      defaultTheme="system"
      disableTransitionOnChange
      enableSystem
      value={THEME_CLASS_VALUES}
      {...(nonce ? { nonce } : {})}
    >
      {children}
    </NextThemeProvider>
  );
}
