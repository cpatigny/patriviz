import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import HomePage, { metadata } from './page';

jest.mock('@/components/auth/sign-in-link-button', () => ({
  SignInLinkButton: ({
    className,
    label = 'Connexion',
  }: {
    className?: string;
    label?: string;
  }) => (
    <a className={className} href="/login">
      {label}
    </a>
  ),
}));

jest.mock('@/components/app/public-header-server', () => ({
  PublicHeaderServer: ({
    showLandingLinks,
  }: {
    showLandingLinks?: boolean;
  }) => {
    const Link = jest.requireActual('next/link').default;

    return (
      <nav>
        {showLandingLinks ? (
          <>
            <Link href="/#fonctionnalites">Fonctionnalités</Link>
            <Link href="/demo">Démo</Link>
            <Link href="/#usages">Guides</Link>
            <Link href="/#tarifs">Tarifs</Link>
          </>
        ) : null}
        <Link href="/login">Connexion</Link>
      </nav>
    );
  },
}));

describe('HomePage', () => {
  it('declares a clear search title for the landing page', () => {
    expect(metadata.title).toBe(
      'Suivi de patrimoine manuel sans connexion bancaire',
    );
    expect(metadata.description).toBe(
      'Suivez PEA, assurance-vie, CTO, crypto et autres comptes dans un tableau de bord clair, sans connecter vos comptes financiers.',
    );
  });

  it('renders the public landing page and primary sign-in CTA', async () => {
    render(await HomePage());

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Votre patrimoine, enfin lisible.',
      }),
    ).toBeVisible();
    expect(
      screen.getByText(
        'Suivez PEA, assurance-vie, CTO, crypto et autres enveloppes sans connexion bancaire.',
      ),
    ).toBeVisible();
    expect(
      screen.getAllByRole('link', { name: 'Créer mon tableau de bord' }).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getByRole('link', { name: 'Essayer la démo' }),
    ).toHaveAttribute('href', '/demo');
    expect(screen.getByText('Suivi patrimonial manuel')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Voir la démo' })).toHaveAttribute(
      'href',
      '/demo',
    );
    expect(screen.getAllByText('Connexion').length).toBeGreaterThan(0);
    expect(screen.getByText('Pourquoi Patriviz')).toBeVisible();
    expect(screen.getByText('Ce que Patriviz couvre')).toBeVisible();
    expect(
      screen.getByRole('heading', {
        name: 'Des fonctionnalités concrètes pour remplacer un suivi dispersé.',
      }),
    ).toBeVisible();
    expect(screen.getByText('Comptes patrimoniaux')).toBeVisible();
    expect(
      screen.getByText('Supports, opérations et valorisations'),
    ).toBeVisible();
    expect(
      screen.getByText('Tableau de bord et fiscalité estimée'),
    ).toBeVisible();
    expect(screen.getAllByText('Usages').length).toBeGreaterThan(0);
    expect(
      screen.getByRole('heading', {
        name: 'Explorez les principaux usages de Patriviz',
      }),
    ).toBeVisible();
    expect(
      screen.getByText(
        'Découvrez comment Patriviz vous aide à suivre votre patrimoine manuellement, sans connexion bancaire, avec une approche plus structurée qu’un tableur.',
      ),
    ).toBeVisible();
    expect(screen.getAllByText('Confidentialité').length).toBeGreaterThan(0);
    expect(
      screen.getByText('Pas d’identifiants bancaires demandés'),
    ).toBeVisible();
    expect(
      screen.getByText(
        'Export et suppression du compte depuis l’espace utilisateur',
      ),
    ).toBeVisible();
    expect(screen.getAllByText('Tarifs').length).toBeGreaterThan(0);
    expect(screen.getByText('Essentiel')).toBeVisible();
    expect(screen.getByText('4,99 €')).toBeVisible();
    expect(screen.getByText('6,99 €')).toBeVisible();
    expect(screen.getByText('ou 48 € / an')).toBeVisible();
    expect(screen.getByText('soit 4 € / mois')).toBeVisible();
    expect(screen.getByText('ou 69 € / an')).toBeVisible();
    expect(screen.getByText('soit 5,75 € / mois')).toBeVisible();
    expect(screen.getByText('10 valorisations')).toBeVisible();
    expect(screen.getByText('10 supports')).toBeVisible();
    expect(screen.getByText('50 opérations')).toBeVisible();
    expect(screen.getByText('100 données fiscales manuelles')).toBeVisible();
    expect(screen.getByText(/10\s?000 valorisations/u)).toBeVisible();
    expect(
      screen.getAllByText('Imports CSV portefeuille et fiscaux inclus').length,
    ).toBeGreaterThan(0);
    expect(
      screen.getByRole('link', { name: 'Choisir Essentiel' }),
    ).toHaveAttribute(
      'href',
      '/login?next=%2Fcheckout%2Fplan&interval=annual&plan=ESSENTIAL',
    );
    expect(screen.getByRole('link', { name: 'Choisir Pro' })).toHaveAttribute(
      'href',
      '/login?next=%2Fcheckout%2Fplan&interval=annual&plan=PRO',
    );
    expect(
      screen.getByText(/aucun identifiant bancaire ou courtier à fournir/u),
    ).toBeVisible();
    expect(screen.getByText('Avant de commencer')).toBeVisible();
    expect(
      screen.getByText('Je ne veux pas connecter mes comptes financiers.'),
    ).toBeVisible();
    expect(screen.getByText('J’ai déjà un fichier Excel.')).toBeVisible();
    expect(
      screen.getByText('Je n’ai pas envie de tout ressaisir.'),
    ).toBeVisible();
    expect(
      document.querySelector('script[type="application/ld+json"]'),
    ).toHaveTextContent('SoftwareApplication');
    expect(
      document.querySelector('script[type="application/ld+json"]'),
    ).toHaveTextContent('WebSite');
    expect(screen.getAllByText('Valeur totale').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Liquidités').length).toBeGreaterThan(0);
    expect(screen.getByText('+44 k€ cette année')).toBeVisible();
    expect(screen.queryByText(/YTD/u)).toBeNull();
    expect(screen.queryByText('Dernières saisies')).toBeNull();
    expect(screen.queryByText('Données fiscales')).toBeNull();
    expect(screen.queryByText('À jour')).toBeNull();
    expect(screen.queryByText('Patrimoine suivi')).toBeNull();
    expect(screen.queryByText('Comptes actifs')).toBeNull();
    expect(
      screen.getByRole('link', { name: 'Fonctionnalités' }),
    ).toHaveAttribute('href', '/#fonctionnalites');
    expect(screen.getByRole('link', { name: 'Démo' })).toHaveAttribute(
      'href',
      '/demo',
    );
    expect(screen.getByRole('link', { name: 'Guides' })).toHaveAttribute(
      'href',
      '/#usages',
    );
    expect(screen.getByRole('link', { name: 'Tarifs' })).toHaveAttribute(
      'href',
      '/#tarifs',
    );
    expect(
      screen
        .getAllByRole('link', { name: 'Connexion' })
        .every((link) => link.getAttribute('href') === '/login'),
    ).toBe(true);
    expect(
      screen.getByRole('link', { name: /Suivi de patrimoine manuel/u }),
    ).toHaveAttribute('href', '/suivi-patrimoine-manuel');
    expect(
      screen.getByRole('link', { name: /Sans connexion bancaire/u }),
    ).toHaveAttribute('href', '/suivi-patrimoine-sans-connexion-bancaire');
    expect(
      screen.getByRole('link', { name: /Alternative à Excel/u }),
    ).toHaveAttribute('href', '/alternative-excel-suivi-patrimoine');
    expect(
      screen.getByRole('link', { name: /Suivi portefeuille bourse/u }),
    ).toHaveAttribute('href', '/suivi-portefeuille-bourse');
    expect(
      screen.getByText(
        'Comparer Patriviz à un tableur pour un suivi plus structuré.',
      ),
    ).toBeVisible();
    expect(
      screen.getByText(
        'Lire actions, ETF, PEA, CTO, opérations et performance ensemble.',
      ),
    ).toBeVisible();
  });
});
