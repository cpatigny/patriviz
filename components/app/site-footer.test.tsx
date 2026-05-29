import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { SiteFooter } from './site-footer';

describe('SiteFooter', () => {
  it('renders the public support and legal links', () => {
    render(<SiteFooter />);

    expect(screen.getByRole('link', { name: 'Support' })).toHaveAttribute(
      'href',
      '/support',
    );
    expect(
      screen.getByRole('link', { name: 'Conditions générales d’utilisation' }),
    ).toHaveAttribute('href', '/terms');
    expect(
      screen.getByRole('link', {
        name: 'Conditions d’abonnement et de vente',
      }),
    ).toHaveAttribute('href', '/subscription-terms');
    expect(
      screen.getByRole('link', { name: 'Politique de confidentialité' }),
    ).toHaveAttribute('href', '/confidentialite');
    expect(
      screen.getByRole('link', { name: 'Mentions légales' }),
    ).toHaveAttribute('href', '/legal-notice');
  });
});
