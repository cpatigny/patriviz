import { describe, expect, it, jest } from '@jest/globals';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const headersMock = jest.fn<() => Promise<Headers>>();
const themeProviderMock = jest.fn(
  ({ children }: { children: ReactNode; nonce?: string }) => (
    <div data-testid="theme-provider">{children}</div>
  ),
);
const siteFooterMock = jest.fn(({ variant }: { variant: string }) => (
  <footer data-variant={variant}>Footer</footer>
));

jest.mock('next/headers', () => ({ headers: headersMock }));

jest.mock('@/components/app/theme-provider', () => ({
  ThemeProvider: themeProviderMock,
}));

jest.mock('@/components/app/site-footer', () => ({
  SiteFooter: siteFooterMock,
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

    const html = renderToStaticMarkup(
      await RootLayout({ children: <main>Dashboard</main> }),
    );

    expect(html).toContain('data-testid="theme-provider"');
    expect(themeProviderMock.mock.calls[0]?.[0]).toEqual(
      expect.objectContaining({ nonce: 'nonce-value' }),
    );
    expect(html).not.toContain('Analytics consent');
    expect(html).toContain('data-variant="public"');
  });

  it('renders the full footer for a protected page marked by the proxy', async () => {
    headersMock.mockResolvedValue(
      new Headers({ 'x-patriviz-private-page': '1' }),
    );
    const { default: RootLayout } = await import('./layout');

    const html = renderToStaticMarkup(
      await RootLayout({ children: <main>Dashboard</main> }),
    );

    expect(html).toContain('data-variant="private"');
  });

  it('renders the app-style footer for a public demo page', async () => {
    headersMock.mockResolvedValue(new Headers({ 'x-patriviz-demo-page': '1' }));
    const { default: RootLayout } = await import('./layout');
    const html = renderToStaticMarkup(
      await RootLayout({ children: <main>Démo</main> }),
    );
    expect(html).toContain('data-variant="demo"');
  });

  it('declares installable web app metadata with theme-aware viewport colors', async () => {
    const { metadata, viewport } = await import('./layout');

    expect(metadata.other).toEqual({ 'darkreader-lock': '1' });
    expect(metadata.appleWebApp).toEqual(
      expect.objectContaining({
        capable: true,
        statusBarStyle: 'default',
        title: 'Patriviz',
      }),
    );
    expect(metadata.icons).toEqual(
      expect.objectContaining({
        apple: [
          {
            url: '/pwa/patriviz-icon-180.png',
            sizes: '180x180',
            type: 'image/png',
          },
        ],
      }),
    );
    expect(viewport.themeColor).toEqual([
      { media: '(prefers-color-scheme: light)', color: '#f5f7fa' },
      { media: '(prefers-color-scheme: dark)', color: '#0a151b' },
    ]);
  });
});
