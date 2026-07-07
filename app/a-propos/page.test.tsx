import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import AboutPage, { metadata } from './page';

jest.mock('@/components/app/public-header-server', () => ({
  PublicHeaderServer: () => <div data-testid="public-header" />,
}));

describe('AboutPage', () => {
  it('explains Patriviz with clear trust wording', async () => {
    render(await AboutPage());

    expect(metadata.title).toBe('À propos');
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Patriviz aide à suivre son patrimoine sans connecter ses comptes.',
      }),
    ).toBeVisible();
    expect(screen.getByText('Pas de connexion bancaire')).toBeVisible();
    expect(screen.getByText('Pas de conseil personnalisé')).toBeVisible();
    expect(
      screen.getByText(/Patriviz est édité par Clément Patigny/u),
    ).toBeVisible();
    expect(
      screen.getByRole('link', { name: /Contacter le support/u }),
    ).toHaveAttribute('href', '/support');
    expect(
      document.querySelector('script[type="application/ld+json"]'),
    ).toHaveTextContent('AboutPage');
  });
});
