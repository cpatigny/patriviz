import type { ReactNode } from 'react';
import Link from 'next/link';

import { AnalyticsPreferencesButton } from '@/components/analytics/analytics-preferences-button';
import { APP_ROUTES } from '@/lib/constants/routes';

/**
 * Global website footer with support and legal links available on public and
 * authenticated Patriviz pages.
 */
export function SiteFooter() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="border-t border-border bg-background text-muted-foreground">
      <div className="mx-auto grid w-full max-w-7xl gap-8 px-6 py-7 text-sm lg:grid-cols-[minmax(0,1fr)_minmax(0,3fr)] lg:gap-12 lg:px-10">
        <div className="space-y-2">
          <p className="font-semibold text-foreground">Patriviz</p>
          <p>© {currentYear} Patriviz</p>
        </div>
        <div className="grid gap-x-8 gap-y-7 sm:grid-cols-2 min-[52rem]:grid-cols-3 xl:grid-cols-5">
          <FooterColumn label="Guides">
            <FooterLink href={APP_ROUTES.wealthTracking}>
              Suivi de patrimoine
            </FooterLink>
            <FooterLink href={APP_ROUTES.manualWealthTracking}>
              Suivi manuel
            </FooterLink>
            <FooterLink href={APP_ROUTES.noBankConnectionWealthTracking}>
              Sans connexion bancaire
            </FooterLink>
            <FooterLink href={APP_ROUTES.excelAlternativeWealthTracking}>
              Alternative à Excel
            </FooterLink>
          </FooterColumn>
          <FooterColumn label="Comptes">
            <FooterLink href={APP_ROUTES.wealthDashboard}>
              Tableau de bord
            </FooterLink>
            <FooterLink href={APP_ROUTES.peaTracking}>Suivi PEA</FooterLink>
            <FooterLink href={APP_ROUTES.assuranceVieTracking}>
              Assurance-vie
            </FooterLink>
            <FooterLink href={APP_ROUTES.ctoTracking}>Suivi CTO</FooterLink>
            <FooterLink href={APP_ROUTES.portfolioCsvImport}>
              Import CSV
            </FooterLink>
            <FooterLink href={APP_ROUTES.capitalGainsTracking}>
              Plus-values
            </FooterLink>
          </FooterColumn>
          <FooterColumn label="Aide">
            <FooterLink href={APP_ROUTES.support}>Support</FooterLink>
            <FooterLink href={APP_ROUTES.calculationMethod}>
              Méthode de calcul
            </FooterLink>
          </FooterColumn>
          <FooterColumn label="Conditions">
            <FooterLink href={APP_ROUTES.terms}>
              Conditions générales d’utilisation
            </FooterLink>
            <FooterLink href={APP_ROUTES.subscriptionTerms}>
              Conditions générales de vente
            </FooterLink>
          </FooterColumn>
          <FooterColumn label="Entreprise">
            <FooterLink href={APP_ROUTES.about}>À propos</FooterLink>
            <FooterLink href={APP_ROUTES.privacy}>
              Politique de confidentialité
            </FooterLink>
            <FooterLink href={APP_ROUTES.cookies}>
              Politique relative aux cookies
            </FooterLink>
            <FooterLink href={APP_ROUTES.legalNotice}>
              Mentions légales
            </FooterLink>
            <AnalyticsPreferencesButton />
          </FooterColumn>
        </div>
      </div>
    </footer>
  );
}

function FooterColumn({
  children,
  label,
}: {
  children: ReactNode;
  label: string;
}) {
  return (
    <nav aria-label={label} className="space-y-3">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
        {label}
      </p>
      <div className="flex flex-col items-start gap-2">{children}</div>
    </nav>
  );
}

function FooterLink({ children, href }: { children: ReactNode; href: string }) {
  return (
    <Link
      href={href}
      className="font-medium text-foreground transition-colors hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
    >
      {children}
    </Link>
  );
}
