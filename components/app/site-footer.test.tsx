import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { SiteFooter } from './site-footer';

describe('SiteFooter', () => {
  it('renders the public support and legal links', () => {
    render(<SiteFooter />);

    expect(screen.getByRole('navigation', { name: 'Aide' })).toBeVisible();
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
      screen.getByRole('link', { name: 'Mentions légales' }),
    ).toHaveAttribute('href', '/legal-notice');
  });
});
