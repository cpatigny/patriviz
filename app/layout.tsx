import type { Metadata } from 'next';
import { Manrope } from 'next/font/google';

import './globals.css';
import { SiteFooter } from '@/components/app/site-footer';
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

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="fr"
      className={cn('h-full', 'antialiased', manrope.variable, 'font-sans')}
    >
      <body className="min-h-full flex flex-col">
        <TooltipProvider>{children}</TooltipProvider>
        <SiteFooter />
        <Toaster />
      </body>
    </html>
  );
}
