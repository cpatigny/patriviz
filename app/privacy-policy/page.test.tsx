import { readFileSync } from 'node:fs';
import { render, screen } from '@testing-library/react';

import {
  CURRENT_PRIVACY_ARCHIVE_PATH,
  CURRENT_PRIVACY_VERSION,
} from '@/lib/legal/legal-documents';
import PrivacyPolicyPage, { metadata } from './page';

jest.mock('@/components/app/public-header-server', () => ({
  PublicHeaderServer: () => <header>Patriviz</header>,
}));

it('publishes private access, revoked-user rights, cookies and legacy payments', async () => {
  render(await PrivacyPolicyPage());
  const archive = readFileSync(CURRENT_PRIVACY_ARCHIVE_PATH, 'utf8');
  expect(
    screen.getByRole('heading', { name: /politique de confidentialité/i }),
  ).toBeVisible();
  expect(screen.getByText('Accès et données traitées')).toBeVisible();
  expect(screen.getByText('Cookies et traceurs')).toBeVisible();
  expect(
    screen.getByText(
      /Google Ads et les mesures de conversion publicitaire sont désactivées/iu,
    ),
  ).toBeVisible();
  expect(screen.getByText(/Si votre invitation a été retirée/iu)).toBeVisible();
  expect(archive).toContain('anciennes données Stripe');
  expect(archive).toContain('clementpatigny.pro@gmail.com');
  expect(archive).not.toContain('support@patriviz.com');
  expect(archive).not.toContain('entrepreneur individuel');
  expect(CURRENT_PRIVACY_VERSION).toBe('2026-11-18');
  expect(metadata.robots).toMatchObject({ index: false });
});
