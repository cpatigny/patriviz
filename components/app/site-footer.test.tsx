import { describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import type { SiteFooter as SiteFooterComponent } from './site-footer';

jest.mock('@/components/analytics/analytics-preferences-button', () => ({
  AnalyticsPreferencesButton: () => (
    <button type="button">Gérer mes préférences de confidentialité</button>
  ),
}));

describe('SiteFooter', () => {
  it('renders the public support and legal links', () => {
    const { SiteFooter } = jest.requireActual('./site-footer') as {
      SiteFooter: typeof SiteFooterComponent;
    };

    render(<SiteFooter />);

    expect(screen.getByRole('navigation', { name: 'Guides' })).toBeVisible();
    expect(screen.getByRole('navigation', { name: 'Comptes' })).toBeVisible();
    expect(screen.getByRole('navigation', { name: 'Outils' })).toBeVisible();
    expect(
      screen.getByRole('navigation', { name: 'Conditions' }),
    ).toBeVisible();
    expect(
      screen.getByRole('navigation', { name: 'Entreprise' }),
    ).toBeVisible();
    expect(screen.getByRole('link', { name: 'Support' })).toHaveAttribute(
      'href',
      '/support',
    );
    expect(
      screen.getByRole('link', { name: 'Méthode de calcul' }),
    ).toHaveAttribute('href', '/methode-calculs');
    expect(
      screen.getByRole('link', { name: 'Tous les outils' }),
    ).toHaveAttribute('href', '/outils');
    expect(
      screen.getByRole('link', { name: 'Performance portefeuille' }),
    ).toHaveAttribute('href', '/calculateur-performance-portefeuille');
    expect(
      screen.getByRole('link', { name: 'Modified Dietz' }),
    ).toHaveAttribute('href', '/calculateur-modified-dietz');
    expect(
      screen.getByRole('link', { name: 'TRI portefeuille' }),
    ).toHaveAttribute('href', '/calculateur-tri-portefeuille');
    expect(screen.getByRole('link', { name: 'TWR' })).toHaveAttribute(
      'href',
      '/calculateur-twr',
    );
    expect(
      screen.getByRole('link', { name: 'Suivi de patrimoine' }),
    ).toHaveAttribute('href', '/suivi-patrimoine');
    expect(
      screen.getByRole('link', { name: 'Suivi patrimoine manuel' }),
    ).toHaveAttribute('href', '/suivi-patrimoine-manuel');
    expect(
      screen.getByRole('link', { name: 'Sans connexion bancaire' }),
    ).toHaveAttribute('href', '/suivi-patrimoine-sans-connexion-bancaire');
    expect(
      screen.getByRole('link', { name: 'Alternative à Excel' }),
    ).toHaveAttribute('href', '/alternative-excel-suivi-patrimoine');
    expect(
      screen.getByRole('link', { name: 'Tableau de bord' }),
    ).toHaveAttribute('href', '/tableau-de-bord-patrimoine');
    expect(
      screen.getByRole('link', { name: 'Portefeuille bourse' }),
    ).toHaveAttribute('href', '/suivi-portefeuille-bourse');
    expect(screen.getByRole('link', { name: 'Suivi PEA' })).toHaveAttribute(
      'href',
      '/suivi-pea',
    );
    expect(
      screen.getByRole('link', { name: 'Suivi assurance-vie' }),
    ).toHaveAttribute('href', '/suivi-assurance-vie');
    expect(screen.getByRole('link', { name: 'Suivi CTO' })).toHaveAttribute(
      'href',
      '/suivi-cto',
    );
    expect(
      screen.getByRole('link', { name: 'Import CSV portefeuille' }),
    ).toHaveAttribute('href', '/import-csv-portefeuille');
    expect(
      screen.getByRole('link', { name: 'Suivi plus-values' }),
    ).toHaveAttribute('href', '/suivi-plus-values');
    expect(
      screen.getByRole('link', { name: 'Conditions générales d’utilisation' }),
    ).toHaveAttribute('href', '/terms');
    expect(
      screen.getByRole('link', {
        name: 'Conditions générales de vente',
      }),
    ).toHaveAttribute('href', '/subscription-terms');
    expect(
      screen.getByRole('link', { name: 'Politique de confidentialité' }),
    ).toHaveAttribute('href', '/privacy-policy');
    expect(screen.getByRole('link', { name: 'À propos' })).toHaveAttribute(
      'href',
      '/a-propos',
    );
    expect(
      screen.getByRole('link', { name: 'Politique relative aux cookies' }),
    ).toHaveAttribute('href', '/cookies-policy');
    expect(
      screen.getByRole('link', { name: 'Mentions légales' }),
    ).toHaveAttribute('href', '/legal-notice');
    expect(
      screen.getByRole('button', {
        name: 'Gérer mes préférences de confidentialité',
      }),
    ).toBeVisible();
  });
});
