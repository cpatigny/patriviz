import type { Metadata, Viewport } from 'next';
import { Manrope } from 'next/font/google';
import { cookies, headers } from 'next/headers';

import './globals.css';
import { SiteFooter } from '@/components/app/site-footer';
import { AnalyticsConsentManager } from '@/components/analytics/analytics-consent-manager';
import { ThemeProvider } from '@/components/app/theme-provider';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import {
  ANALYTICS_CONSENT_COOKIE,
  parseAnalyticsConsentStatus,
} from '@/lib/analytics/consent';
import { cn } from '@/lib/utils';

const manrope = Manrope({
  variable: '--font-manrope',
  subsets: ['latin'],
});

const SITE_DESCRIPTION =
  'Suivez PEA, assurance-vie, CTO, crypto et autres enveloppes dans un tableau de bord patrimonial manuel, sans connexion bancaire.';

export const metadata: Metadata = {
  applicationName: 'Patriviz',
  metadataBase: new URL('https://patriviz.com'),
  title: {
    default: 'Patriviz',
    template: '%s | Patriviz',
  },
  alternates: {
    canonical: '/',
  },
  description: SITE_DESCRIPTION,
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Patriviz',
  },
  icons: {
    apple: [
      {
        url: '/pwa/patriviz-icon-180.png',
        sizes: '180x180',
        type: 'image/png',
      },
    ],
  },
  openGraph: {
    title: 'Patriviz',
    description: SITE_DESCRIPTION,
    url: '/',
    siteName: 'Patriviz',
    locale: 'fr_FR',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Patriviz',
    description: SITE_DESCRIPTION,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
    },
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f5f7fa' },
    { media: '(prefers-color-scheme: dark)', color: '#0a151b' },
  ],
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [headerStore, cookieStore] = await Promise.all([headers(), cookies()]);
  const nonce = headerStore.get('x-nonce') ?? undefined;
  const analyticsConsentStatus = parseAnalyticsConsentStatus(
    cookieStore.get(ANALYTICS_CONSENT_COOKIE)?.value,
  );

  return (
    <html
      lang="fr"
      className={cn('h-full', 'antialiased', manrope.variable, 'font-sans')}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col">
        <ThemeProvider nonce={nonce}>
          <TooltipProvider>{children}</TooltipProvider>
          <SiteFooter />
          <AnalyticsConsentManager
            initialStatus={analyticsConsentStatus}
            nonce={nonce}
          />
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
