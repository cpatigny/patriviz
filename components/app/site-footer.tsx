import type { ReactNode } from 'react';
import Link from 'next/link';

import { APP_ROUTES } from '@/lib/constants/routes';

type SiteFooterProps = {
  variant: 'private' | 'public' | 'demo';
};

/** Shows the compact entry footer or the original grouped app navigation. */
export function SiteFooter({ variant }: SiteFooterProps) {
  if (variant === 'public') {
    return (
      <footer className="border-t border-border bg-background px-6 py-6 text-sm text-muted-foreground">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4">
          <span>© {new Date().getFullYear()} Patriviz</span>
          <nav
            aria-label="Informations et confidentialité"
            className="flex flex-wrap gap-x-5 gap-y-2"
          >
            <Link href={APP_ROUTES.terms} className="hover:text-foreground">
              Conditions d’utilisation
            </Link>
            <Link href={APP_ROUTES.privacy} className="hover:text-foreground">
              Politique de confidentialité
            </Link>
          </nav>
        </div>
      </footer>
    );
  }

  if (variant === 'demo') {
    return (
      <footer className="border-t border-border bg-background text-muted-foreground">
        <div className="mx-auto grid w-full max-w-7xl gap-8 px-6 py-7 text-sm lg:grid-cols-[minmax(10rem,0.6fr)_minmax(0,3.4fr)] lg:gap-10 lg:px-10">
          <div className="space-y-2">
            <p className="font-semibold text-foreground">Patriviz</p>
            <p>© {new Date().getFullYear()} Patriviz</p>
          </div>
          <div className="grid gap-7 sm:grid-cols-2">
            <FooterColumn label="Démonstration">
              <p>Données fictives · Lecture seule</p>
            </FooterColumn>
            <FooterColumn label="Conditions">
              <FooterLink href={APP_ROUTES.terms}>
                Conditions d’utilisation
              </FooterLink>
              <FooterLink href={APP_ROUTES.privacy}>
                Politique de confidentialité
              </FooterLink>
            </FooterColumn>
          </div>
        </div>
      </footer>
    );
  }

  return (
    <footer className="border-t border-border bg-background text-muted-foreground">
      <div className="mx-auto grid w-full max-w-7xl gap-8 px-6 py-7 text-sm lg:grid-cols-[minmax(10rem,0.6fr)_minmax(0,3.4fr)] lg:gap-10 lg:px-10">
        <div className="space-y-2">
          <p className="font-semibold text-foreground">Patriviz</p>
          <p>© {new Date().getFullYear()} Patriviz</p>
        </div>
        <div className="grid gap-x-10 gap-y-7 sm:grid-cols-2 xl:grid-cols-5">
          <FooterColumnGroup>
            <FooterGuidesColumn />
            <FooterToolsColumn />
            <FooterCompanyColumn />
          </FooterColumnGroup>
          <FooterColumnGroup>
            <FooterAccountsColumn />
            <FooterTermsColumn />
          </FooterColumnGroup>
        </div>
      </div>
    </footer>
  );
}

function FooterColumnGroup({ children }: { children: ReactNode }) {
  return <div className="grid content-start gap-7 xl:contents">{children}</div>;
}

function FooterGuidesColumn() {
  return (
    <FooterColumn label="Guides" className="xl:order-1">
      <FooterLink href={APP_ROUTES.wealthTracking}>
        Suivi de patrimoine
      </FooterLink>
      <FooterLink href={APP_ROUTES.manualWealthTracking}>
        Suivi patrimoine manuel
      </FooterLink>
      <FooterLink href={APP_ROUTES.noBankConnectionWealthTracking}>
        Sans connexion bancaire
      </FooterLink>
      <FooterLink href={APP_ROUTES.excelAlternativeWealthTracking}>
        Alternative à Excel
      </FooterLink>
      <FooterLink href={APP_ROUTES.calculationMethod}>
        Méthode de calcul
      </FooterLink>
    </FooterColumn>
  );
}

function FooterToolsColumn() {
  return (
    <FooterColumn label="Outils" className="xl:order-3">
      <FooterLink href={APP_ROUTES.tools}>Tous les outils</FooterLink>
      <FooterLink href={APP_ROUTES.performancePortfolioCalculator}>
        Performance portefeuille
      </FooterLink>
      <FooterLink href={APP_ROUTES.modifiedDietzCalculator}>
        Modified Dietz
      </FooterLink>
      <FooterLink href={APP_ROUTES.xirrPortfolioCalculator}>
        TRI portefeuille
      </FooterLink>
      <FooterLink href={APP_ROUTES.twrCalculator}>TWR</FooterLink>
    </FooterColumn>
  );
}

function FooterAccountsColumn() {
  return (
    <FooterColumn label="Comptes" className="xl:order-2">
      <FooterLink href={APP_ROUTES.wealthDashboard}>Tableau de bord</FooterLink>
      <FooterLink href={APP_ROUTES.stockPortfolioTracking}>
        Portefeuille bourse
      </FooterLink>
      <FooterLink href={APP_ROUTES.peaTracking}>Suivi PEA</FooterLink>
      <FooterLink href={APP_ROUTES.assuranceVieTracking}>
        Suivi assurance-vie
      </FooterLink>
      <FooterLink href={APP_ROUTES.ctoTracking}>Suivi CTO</FooterLink>
      <FooterLink href={APP_ROUTES.portfolioCsvImport}>
        Import CSV portefeuille
      </FooterLink>
      <FooterLink href={APP_ROUTES.capitalGainsTracking}>
        Suivi plus-values
      </FooterLink>
    </FooterColumn>
  );
}

function FooterTermsColumn() {
  return (
    <FooterColumn label="Conditions" className="xl:order-4">
      <FooterLink href={APP_ROUTES.terms}>
        Conditions générales d’utilisation
      </FooterLink>
    </FooterColumn>
  );
}

function FooterCompanyColumn() {
  return (
    <FooterColumn label="Entreprise" className="xl:order-5">
      <FooterLink href={APP_ROUTES.about}>À propos</FooterLink>
      <FooterLink href={APP_ROUTES.support}>Support</FooterLink>
      <FooterLink href={APP_ROUTES.privacy}>
        Politique de confidentialité
      </FooterLink>
    </FooterColumn>
  );
}

function FooterColumn({
  children,
  className = '',
  label,
}: {
  children: ReactNode;
  className?: string;
  label: string;
}) {
  return (
    <nav aria-label={label} className={`space-y-3 ${className}`}>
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
      className="text-left font-medium text-foreground transition-colors hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
    >
      {children}
    </Link>
  );
}
