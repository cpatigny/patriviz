import { describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';

const headersMock = jest.fn<() => Promise<Headers>>();
const themeProviderMock = jest.fn(
  ({ children }: { children: ReactNode; nonce?: string }) => (
    <div data-testid="theme-provider">{children}</div>
  ),
);

jest.mock('next/headers', () => ({
  headers: headersMock,
}));

jest.mock('@/components/app/theme-provider', () => ({
  ThemeProvider: themeProviderMock,
}));

jest.mock('@/components/app/site-footer', () => ({
  SiteFooter: () => <footer>Footer</footer>,
}));

jest.mock('@/components/ui/sonner', () => ({
  Toaster: () => <div>Toaster</div>,
}));

jest.mock('@/components/ui/tooltip', () => ({
  TooltipProvider: ({ children }: { children: ReactNode }) => (
    <div>{children}</div>
  ),
}));

describe('RootLayout', () => {
  it('passes the CSP nonce header to the theme provider', async () => {
    headersMock.mockResolvedValue(new Headers({ 'x-nonce': 'nonce-value' }));
    const { default: RootLayout } = await import('./layout');

    render(await RootLayout({ children: <main>Dashboard</main> }));

    expect(screen.getByTestId('theme-provider')).toBeInTheDocument();
    expect(themeProviderMock.mock.calls[0]?.[0]).toEqual(
      expect.objectContaining({ nonce: 'nonce-value' }),
    );
  });
});
