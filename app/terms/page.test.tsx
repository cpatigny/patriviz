import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';

import {
  CURRENT_TERMS_ARCHIVE_PATH,
  CURRENT_TERMS_VERSION,
} from '@/lib/legal/legal-documents';
import TermsPage, { metadata } from './page';

jest.mock('@/components/app/public-header-server', () => ({
  PublicHeaderServer: () => {
    const Link = jest.requireActual('next/link').default;

    return <Link href="/">Patriviz</Link>;
  },
}));

describe('TermsPage', () => {
  it('keeps the terms out of search indexing with a self-canonical URL', () => {
    expect(metadata.robots).toEqual({
      index: false,
      follow: true,
    });
    expect(metadata.alternates?.canonical).not.toBe('/');
    expect(metadata.alternates?.canonical).toBe('/terms');
  });

  it('renders the current archived terms document', async () => {
    const archive = readFileSync(CURRENT_TERMS_ARCHIVE_PATH, 'utf8');

    render(await TermsPage());

    expect(
      screen.getByRole('heading', {
        name: 'Conditions générales d’utilisation',
      }),
    ).toBeVisible();
    expect(screen.getByRole('link', { name: /Patriviz/u })).toHaveAttribute(
      'href',
      '/',
    );
    expect(screen.getByText('Absence de conseil personnalisé')).toBeVisible();
    expect(screen.getByText('Version du 9 juin 2026')).toBeVisible();
    expect(screen.getByText('Description du service')).toBeVisible();
    expect(
      screen.getByText(/ne constituent pas une recommandation personnalisée/u),
    ).toBeVisible();
    expect(
      screen.getByText(/L’utilisateur reste seul responsable/u),
    ).toBeVisible();
    expect(
      screen.getByText('Données saisies ou importées par l’utilisateur'),
    ).toBeVisible();
    expect(screen.getByText('Usage autorisé')).toBeVisible();
    expect(
      screen.getByText(/plafonds techniques de volume participent/u),
    ).toBeVisible();
    expect(
      screen.getByText('Modification des Conditions générales d’utilisation'),
    ).toBeVisible();
    expect(archive).toContain(
      'Les présentes Conditions générales d’utilisation définissent les règles applicables à l’accès et à l’utilisation de Patriviz.',
    );
    expect(archive).toContain(
      'Les quotas commerciaux et les plafonds techniques de volume',
    );
    expect(archive).not.toContain('draft V1');
    expect(archive).not.toContain('mise en production publique');
    expect(CURRENT_TERMS_VERSION).toBe('2026-06-09');
  });
});
