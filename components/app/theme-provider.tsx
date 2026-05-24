'use client';

import { ThemeProvider as NextThemeProvider } from 'next-themes';
import type { ReactNode } from 'react';

type ThemeProviderProps = {
  children: ReactNode;
  nonce?: string | undefined;
};

export const THEME_CLASS_VALUES = {
  dark: 'dark',
  light: 'light',
} as const;

/**
 * Provides the app-wide color theme contract with system preference as the
 * default. Light uses the base app styles and dark uses Tailwind's standard
 * `dark:` class contract.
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
