import type { Metadata, Viewport } from 'next';
import { Manrope } from 'next/font/google';
import { headers } from 'next/headers';

import './globals.css';
import { SiteFooter } from '@/components/app/site-footer';
import { ThemeProvider } from '@/components/app/theme-provider';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

const manrope = Manrope({
  variable: '--font-manrope',
  subsets: ['latin'],
});

const SITE_DESCRIPTION =
  'Patriviz est un espace privé de suivi patrimonial accessible sur invitation.';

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
  other: { 'darkreader-lock': '1' },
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
    index: false,
    follow: false,
    googleBot: {
      index: false,
      follow: false,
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
  const headerStore = await headers();
  const nonce = headerStore.get('x-nonce') ?? undefined;
  const footerVariant =
    headerStore.get('x-patriviz-private-page') === '1'
      ? 'private'
      : headerStore.get('x-patriviz-demo-page') === '1'
        ? 'demo'
        : 'public';

  return (
    <html
      lang="fr"
      className={cn('h-full', 'antialiased', manrope.variable, 'font-sans')}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col">
        <ThemeProvider nonce={nonce}>
          <TooltipProvider>{children}</TooltipProvider>
          <SiteFooter variant={footerVariant} />
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
