import { describe, expect, it, jest } from '@jest/globals';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const headersMock = jest.fn<() => Promise<Headers>>();
const cookiesMock = jest.fn<
  () => Promise<{
    get: (name: string) => { value: string } | undefined;
  }>
>();
const themeProviderMock = jest.fn(
  ({ children }: { children: ReactNode; nonce?: string }) => (
    <div data-testid="theme-provider">{children}</div>
  ),
);

jest.mock('next/headers', () => ({
  cookies: cookiesMock,
  headers: headersMock,
}));

jest.mock('@/components/app/theme-provider', () => ({
  ThemeProvider: themeProviderMock,
}));

jest.mock('@/components/app/site-footer', () => ({
  SiteFooter: () => <footer>Footer</footer>,
}));

jest.mock('@/components/analytics/analytics-consent-manager', () => ({
  AnalyticsConsentManager: ({
    initialStatus,
    nonce,
  }: {
    initialStatus?: string;
    nonce?: string;
  }) => (
    <div data-analytics-nonce={nonce}>Analytics consent: {initialStatus}</div>
  ),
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
    cookiesMock.mockResolvedValue({ get: () => undefined });
    const { default: RootLayout } = await import('./layout');

    const html = renderToStaticMarkup(
      await RootLayout({ children: <main>Dashboard</main> }),
    );

    expect(html).toContain('data-testid="theme-provider"');
    expect(themeProviderMock.mock.calls[0]?.[0]).toEqual(
      expect.objectContaining({ nonce: 'nonce-value' }),
    );
    expect(html).toContain('data-analytics-nonce="nonce-value"');
  });

  it('declares installable web app metadata with theme-aware viewport colors', async () => {
    const { metadata, viewport } = await import('./layout');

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

  it('passes the current analytics consent cookie status to the server render', async () => {
    headersMock.mockResolvedValue(new Headers({ 'x-nonce': 'nonce-value' }));
    cookiesMock.mockResolvedValue({
      get: () => ({
        value: encodeURIComponent(
          JSON.stringify({
            status: 'denied',
            version: 'analytics-consent-v5',
          }),
        ),
      }),
    });
    const { default: RootLayout } = await import('./layout');

    const html = renderToStaticMarkup(
      await RootLayout({ children: <main>Dashboard</main> }),
    );

    expect(html).toContain('Analytics consent: denied');
  });
});
