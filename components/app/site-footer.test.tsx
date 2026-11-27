import { render, screen } from '@testing-library/react';

import { SiteFooter } from './site-footer';

it('shows public legal information without private navigation', () => {
  render(<SiteFooter variant="public" />);
  expect(
    screen.getByRole('navigation', {
      name: /informations et confidentialité/i,
    }),
  ).toBeVisible();
  expect(
    screen.getByRole('link', { name: /conditions d’utilisation/i }),
  ).toHaveAttribute('href', '/terms');
  expect(
    screen.getByRole('link', { name: /politique de confidentialité/i }),
  ).toHaveAttribute('href', '/privacy-policy');
  expect(screen.queryByRole('button', { name: /préférences/i })).toBeNull();
  expect(screen.queryByRole('link', { name: /démo/i })).toBeNull();
  expect(
    screen.queryByRole('link', { name: /vente|tarifs|guides/i }),
  ).toBeNull();
});

it('uses the app footer layout for the demo without links into private routes', () => {
  render(<SiteFooter variant="demo" />);
  expect(screen.getByText('Données fictives · Lecture seule')).toBeVisible();
  expect(
    screen.getByRole('link', { name: 'Conditions d’utilisation' }),
  ).toHaveAttribute('href', '/terms');
  expect(
    screen.queryByRole('link', {
      name: /démo|tableau de bord|comptes|paramètres/i,
    }),
  ).toBeNull();
});

it('restores the original guide, account, tool, conditions and company groups for private pages', () => {
  render(<SiteFooter variant="private" />);

  const expectedGroups = {
    Guides: [
      ['/suivi-patrimoine', 'Suivi de patrimoine'],
      ['/suivi-patrimoine-manuel', 'Suivi patrimoine manuel'],
      ['/suivi-patrimoine-sans-connexion-bancaire', 'Sans connexion bancaire'],
      ['/alternative-excel-suivi-patrimoine', 'Alternative à Excel'],
      ['/methode-calculs', 'Méthode de calcul'],
    ],
    Comptes: [
      ['/tableau-de-bord-patrimoine', 'Tableau de bord'],
      ['/suivi-portefeuille-bourse', 'Portefeuille bourse'],
      ['/suivi-pea', 'Suivi PEA'],
      ['/suivi-assurance-vie', 'Suivi assurance-vie'],
      ['/suivi-cto', 'Suivi CTO'],
      ['/import-csv-portefeuille', 'Import CSV portefeuille'],
      ['/suivi-plus-values', 'Suivi plus-values'],
    ],
    Outils: [
      ['/outils', 'Tous les outils'],
      ['/calculateur-performance-portefeuille', 'Performance portefeuille'],
      ['/calculateur-modified-dietz', 'Modified Dietz'],
      ['/calculateur-tri-portefeuille', 'TRI portefeuille'],
      ['/calculateur-twr', 'TWR'],
    ],
    Conditions: [['/terms', 'Conditions générales d’utilisation']],
    Entreprise: [
      ['/a-propos', 'À propos'],
      ['/support', 'Support'],
      ['/privacy-policy', 'Politique de confidentialité'],
    ],
  };

  for (const [label, expectedLinks] of Object.entries(expectedGroups)) {
    const navigation = screen.getByRole('navigation', { name: label });
    expect(
      Array.from(navigation.querySelectorAll('a'), (link) => [
        link.getAttribute('href'),
        link.textContent,
      ]),
    ).toEqual(expectedLinks);
  }

  expect(
    screen.queryByRole('link', { name: /vente|mentions légales|cookies/i }),
  ).toBeNull();
  expect(screen.queryByRole('button', { name: /préférences/i })).toBeNull();
});
