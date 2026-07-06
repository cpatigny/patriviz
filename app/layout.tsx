import type { Metadata, Viewport } from 'next';
import { Manrope } from 'next/font/google';
import { headers } from 'next/headers';

import './globals.css';
import { SiteFooter } from '@/components/app/site-footer';
import { AnalyticsConsentManager } from '@/components/analytics/analytics-consent-manager';
import { ThemeProvider } from '@/components/app/theme-provider';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

const manrope = Manrope({
  variable: '--font-manrope',
  subsets: ['latin'],
});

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
  description:
    'Suivez votre patrimoine manuellement avec un tableau de bord clair, sans connexion bancaire ni agrégation automatique.',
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
    description:
      'Le tableau de bord patrimonial manuel pour suivre vos comptes sans connexion bancaire ni agrégation automatique.',
    url: '/',
    siteName: 'Patriviz',
    locale: 'fr_FR',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Patriviz',
    description:
      'Le tableau de bord patrimonial manuel pour suivre vos comptes sans connexion bancaire ni agrégation automatique.',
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
    { media: '(prefers-color-scheme: dark)', color: '#070707' },
  ],
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const nonce = (await headers()).get('x-nonce') ?? undefined;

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
          <AnalyticsConsentManager />
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
