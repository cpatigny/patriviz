import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';

import { CURRENT_PRIVACY_ARCHIVE_PATH } from '@/lib/legal/legal-documents';
import PrivacyPolicyPage from './page';

jest.mock('@/components/app/public-header-server', () => ({
  PublicHeaderServer: () => {
    const Link = jest.requireActual('next/link').default;

    return <Link href="/">Patriviz</Link>;
  },
}));

describe('PrivacyPolicyPage', () => {
  it('renders the current archived privacy policy document', async () => {
    const archive = readFileSync(CURRENT_PRIVACY_ARCHIVE_PATH, 'utf8');

    render(await PrivacyPolicyPage());

    expect(
      screen.getByRole('heading', { name: 'Politique de confidentialité' }),
    ).toBeVisible();
    expect(screen.getByRole('link', { name: /Patriviz/u })).toHaveAttribute(
      'href',
      '/',
    );
    expect(
      screen.queryByRole('link', { name: 'Retour à l’accueil' }),
    ).toBeNull();
    expect(screen.getByText('Responsable et contact')).toBeVisible();
    expect(
      screen.getByText(/ne constituent pas un conseil financier/u),
    ).toBeVisible();
    expect(screen.getByText(/support@patriviz\.com/u)).toBeVisible();
    expect(screen.getByText('Analytics et cookies')).toBeVisible();
    expect(
      screen.getByText(/Patriviz n’utilise pas d’analytics/u),
    ).toBeVisible();
    expect(
      screen.getByText(/décrits dans la présente politique/u),
    ).toBeVisible();
    expect(
      screen.getByText(/preuve minimale pseudonymisée peut être conservée/u),
    ).toBeVisible();
    expect(screen.getByText('Stripe')).toBeVisible();
    expect(
      screen.getByText(/Données de paiement et d’abonnement Stripe/u),
    ).toBeVisible();
    expect(screen.getByText('UptimeRobot')).toBeVisible();
    expect(screen.getByText(/opposition, la limitation/u)).toBeVisible();
    expect(screen.getByText(/sauf prolongation permise/u)).toBeVisible();
    expect(archive).toContain(
      'Les preuves d’acceptation des Conditions générales d’utilisation et de la Politique de confidentialité sont conservées pendant la durée d’utilisation du service.',
    );
    expect(archive).not.toContain('à configurer en production');
  });
});
