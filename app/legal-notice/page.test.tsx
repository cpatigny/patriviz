import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import LegalNoticePage, { metadata } from './page';

jest.mock('@/components/app/public-header-server', () => ({
  PublicHeaderServer: () => {
    const Link = jest.requireActual('next/link').default;

    return <Link href="/">Patriviz</Link>;
  },
}));

describe('LegalNoticePage', () => {
  it('renders the published legal notice', async () => {
    render(await LegalNoticePage());

    expect(
      screen.getByRole('heading', { name: 'Mentions légales' }),
    ).toBeVisible();
    expect(
      screen.getByText('Patriviz, édité par Clément Patigny'),
    ).toBeVisible();
    expect(screen.getByText('Service')).toBeVisible();
    expect(screen.getAllByText('Patriviz')).toHaveLength(2);
    expect(screen.getAllByText('Éditeur')).toHaveLength(2);
    expect(
      screen.getByText('Clément Patigny, entrepreneur individuel'),
    ).toBeVisible();
    expect(screen.getByText('SIREN')).toBeVisible();
    expect(screen.getByText('105 441 208')).toBeVisible();
    expect(screen.getByText('SIRET')).toBeVisible();
    expect(screen.getByText('105 441 208 00011')).toBeVisible();
    expect(screen.getByText('Immatriculation')).toBeVisible();
    expect(
      screen.getByText(
        'Immatriculé au Registre national des entreprises (RNE) depuis le 26/05/2026',
      ),
    ).toBeVisible();
    expect(screen.getByText('TVA')).toBeVisible();
    expect(
      screen.getByText('TVA non applicable, art. 293 B du CGI'),
    ).toBeVisible();
    expect(screen.getByText('Téléphone')).toBeVisible();
    expect(screen.getByText('07 81 41 59 39')).toBeVisible();
    expect(screen.getByText('Vercel Inc.')).toBeVisible();
    expect(screen.getByText(/440 N Barranca Ave #4133/u)).toBeVisible();
    expect(screen.getByText('Confidentialité et contact RGPD')).toBeVisible();
    expect(
      screen.getByText(/ne constituent pas un conseil financier/u),
    ).toBeVisible();
  });

  it('keeps the legal notice out of search indexing with a self-canonical URL', () => {
    expect(metadata.robots).toEqual({
      follow: true,
      index: false,
    });
    expect(metadata.alternates?.canonical).not.toBe('/');
    expect(metadata.alternates?.canonical).toBe('/legal-notice');
  });
});
