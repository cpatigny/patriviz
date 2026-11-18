import { readFileSync } from 'node:fs';
import { render, screen } from '@testing-library/react';

import {
  CURRENT_TERMS_ARCHIVE_PATH,
  CURRENT_TERMS_VERSION,
} from '@/lib/legal/legal-documents';
import TermsPage, { metadata } from './page';

jest.mock('@/components/app/public-header-server', () => ({
  PublicHeaderServer: () => <header>Patriviz</header>,
}));

it('publishes archived private access terms without a paid offer', async () => {
  render(await TermsPage());
  const archive = readFileSync(CURRENT_TERMS_ARCHIVE_PATH, 'utf8');
  expect(
    screen.getByRole('heading', {
      name: /conditions d’utilisation de patriviz/i,
    }),
  ).toBeVisible();
  expect(screen.getByText('Accès sur invitation')).toBeVisible();
  expect(
    screen.getByText(/aucun abonnement ni paiement n’est proposé/iu),
  ).toBeVisible();
  expect(
    screen.getByText(
      /retirée peut demander l’accès, l’export ou la suppression/iu,
    ),
  ).toBeVisible();
  expect(archive).toContain('Hébergement : Vercel Inc.');
  expect(archive).toContain('clementpatigny.pro@gmail.com');
  expect(archive).not.toContain('support@patriviz.com');
  expect(archive).not.toContain('entrepreneur individuel');
  expect(CURRENT_TERMS_VERSION).toBe('2026-11-18');
  expect(metadata.robots).toMatchObject({ index: false });
});
