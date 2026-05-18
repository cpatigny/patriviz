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
  title: 'Patriviz',
  description: 'Application privée Patriviz',
  robots: {
    index: false,
    follow: false,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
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
