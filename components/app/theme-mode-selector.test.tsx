import { beforeEach, describe, expect, it } from '@jest/globals';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { APP_SHELL_COPY } from '@/lib/constants/navigation';

import { THEME_CLASS_VALUES, ThemeProvider } from './theme-provider';
import { ThemeModeSelector } from './theme-mode-selector';

describe('ThemeModeSelector', () => {
  beforeEach(() => {
    localStorage.clear();
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: () => ({
        addEventListener: () => undefined,
        addListener: () => undefined,
        matches: false,
        removeEventListener: () => undefined,
        removeListener: () => undefined,
      }),
    });
  });

  it('opens theme choices from a dedicated icon button', async () => {
    render(
      <ThemeProvider>
        <ThemeModeSelector />
      </ThemeProvider>,
    );

    await waitFor(() =>
      expect(
        screen.getByRole('button', {
          name: APP_SHELL_COPY.themeButtonLabel,
        }),
      ).not.toBeDisabled(),
    );
    expect(
      screen.getByRole('button', { name: APP_SHELL_COPY.themeButtonLabel }),
    ).toHaveAttribute('aria-haspopup', 'menu');
    fireEvent.click(
      screen.getByRole('button', { name: APP_SHELL_COPY.themeButtonLabel }),
    );

    expect(screen.getByText(APP_SHELL_COPY.themeButtonLabel)).toHaveClass(
      'sr-only',
    );
    expect(
      await screen.findByRole('menuitem', { name: 'Clair' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('menuitem', { name: 'Sombre' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('menuitem', { name: 'Système' }),
    ).toBeInTheDocument();
  });

  it('stores the selected theme mode', async () => {
    render(
      <ThemeProvider>
        <ThemeModeSelector />
      </ThemeProvider>,
    );

    await waitFor(() =>
      expect(
        screen.getByRole('button', {
          name: APP_SHELL_COPY.themeButtonLabel,
        }),
      ).not.toBeDisabled(),
    );
    fireEvent.click(
      screen.getByRole('button', { name: APP_SHELL_COPY.themeButtonLabel }),
    );
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Clair' }));

    expect(localStorage.getItem('theme')).toBe('light');
  });

  it('activates Tailwind dark variants for the dark theme', async () => {
    render(
      <ThemeProvider>
        <ThemeModeSelector />
      </ThemeProvider>,
    );

    await waitFor(() =>
      expect(
        screen.getByRole('button', {
          name: APP_SHELL_COPY.themeButtonLabel,
        }),
      ).not.toBeDisabled(),
    );
    fireEvent.click(
      screen.getByRole('button', { name: APP_SHELL_COPY.themeButtonLabel }),
    );
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Sombre' }));

    expect(document.documentElement).toHaveClass(THEME_CLASS_VALUES.dark);
  });
});
