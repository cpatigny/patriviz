import type { ReactNode } from 'react';
import Link from 'next/link';

import { APP_ROUTES } from '@/lib/constants/routes';

/**
 * Global website footer with legal and support links available on public and
 * authenticated Patriviz pages.
 */
export function SiteFooter() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="border-t border-border bg-background text-muted-foreground">
      <div className="mx-auto flex w-full max-w-7xl flex-col items-center gap-3 px-6 py-6 text-center text-sm sm:flex-row sm:justify-between sm:text-left lg:px-10">
        <p>© {currentYear} Patriviz</p>
        <nav
          aria-label="Liens légaux et support"
          className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2"
        >
          <FooterLink href={APP_ROUTES.support}>Support</FooterLink>
          <FooterLink href={APP_ROUTES.terms}>
            Conditions générales d’utilisation
          </FooterLink>
          <FooterLink href={APP_ROUTES.subscriptionTerms}>
            Conditions d’abonnement et de vente
          </FooterLink>
          <FooterLink href={APP_ROUTES.privacy}>
            Politique de confidentialité
          </FooterLink>
          <FooterLink href={APP_ROUTES.legalNotice}>
            Mentions légales
          </FooterLink>
        </nav>
      </div>
    </footer>
  );
}

function FooterLink({ children, href }: { children: ReactNode; href: string }) {
  return (
    <Link
      href={href}
      className="font-medium text-zinc-300 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20"
    >
      {children}
    </Link>
  );
}
