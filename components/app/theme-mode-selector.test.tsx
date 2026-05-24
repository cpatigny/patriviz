import { beforeEach, describe, expect, it } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';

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

  it('opens theme choices from a dedicated icon button', () => {
    render(
      <ThemeProvider>
        <ThemeModeSelector />
      </ThemeProvider>,
    );

    fireEvent.click(
      screen.getByRole('button', { name: APP_SHELL_COPY.themeButtonLabel }),
    );

    expect(screen.getByText(APP_SHELL_COPY.themeButtonLabel)).toHaveClass(
      'sr-only',
    );
    expect(screen.getByRole('menuitem', { name: 'Clair' })).toBeInTheDocument();
    expect(
      screen.getByRole('menuitem', { name: 'Sombre' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('menuitem', { name: 'Système' }),
    ).toBeInTheDocument();
  });

  it('stores the selected theme mode', () => {
    render(
      <ThemeProvider>
        <ThemeModeSelector />
      </ThemeProvider>,
    );

    fireEvent.click(
      screen.getByRole('button', { name: APP_SHELL_COPY.themeButtonLabel }),
    );
    fireEvent.click(screen.getByRole('menuitem', { name: 'Clair' }));

    expect(localStorage.getItem('theme')).toBe('light');
  });

  it('does not activate Tailwind dark variants for the dark theme', () => {
    document.documentElement.classList.add('dark');

    render(
      <ThemeProvider>
        <ThemeModeSelector />
      </ThemeProvider>,
    );

    fireEvent.click(
      screen.getByRole('button', { name: APP_SHELL_COPY.themeButtonLabel }),
    );
    fireEvent.click(screen.getByRole('menuitem', { name: 'Sombre' }));

    expect(document.documentElement).not.toHaveClass('dark');
    expect(document.documentElement).toHaveClass(THEME_CLASS_VALUES.dark);
  });
});
