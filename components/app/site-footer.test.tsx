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

    expect(screen.getByRole('navigation', { name: 'Aide' })).toBeVisible();
    expect(screen.getByRole('navigation', { name: 'Guides' })).toBeVisible();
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
      screen.getByRole('link', { name: 'Suivi de patrimoine' }),
    ).toHaveAttribute('href', '/suivi-patrimoine');
    expect(screen.getByRole('link', { name: 'Suivi manuel' })).toHaveAttribute(
      'href',
      '/suivi-patrimoine-manuel',
    );
    expect(
      screen.getByRole('link', { name: 'Sans connexion bancaire' }),
    ).toHaveAttribute('href', '/suivi-patrimoine-sans-connexion-bancaire');
    expect(
      screen.getByRole('link', { name: 'Alternative à Excel' }),
    ).toHaveAttribute('href', '/alternative-excel-suivi-patrimoine');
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
