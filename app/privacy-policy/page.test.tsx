import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';

import {
  CURRENT_PRIVACY_ARCHIVE_PATH,
  CURRENT_PRIVACY_VERSION,
} from '@/lib/legal/legal-documents';
import PrivacyPolicyPage, { metadata } from './page';

jest.mock('@/components/app/public-header-server', () => ({
  PublicHeaderServer: () => {
    const Link = jest.requireActual('next/link').default;

    return <Link href="/">Patriviz</Link>;
  },
}));

describe('PrivacyPolicyPage', () => {
  it('keeps the privacy policy out of search indexing with a self-canonical URL', () => {
    expect(metadata.robots).toEqual({
      index: false,
      follow: true,
    });
    expect(metadata.alternates?.canonical).not.toBe('/');
    expect(metadata.alternates?.canonical).toBe('/privacy-policy');
  });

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
    expect(screen.getByText('Version du 12 septembre 2026')).toBeVisible();
    expect(
      screen.getByText(/Clément Patigny, entrepreneur individuel/u),
    ).toBeVisible();
    expect(
      screen.getByText(/ne constituent pas un conseil financier/u),
    ).toBeVisible();
    expect(screen.getByText(/support@patriviz\.com/u)).toBeVisible();
    expect(screen.getByText('Analytics et cookies')).toBeVisible();
    expect(screen.getAllByText(/PostHog Cloud EU/u).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Google Ads/u).length).toBeGreaterThan(0);
    expect(
      screen.getByText(/Gérer mes préférences de confidentialité/u),
    ).toBeVisible();
    expect(
      screen.getByText(/stockage local de votre navigateur/u),
    ).toBeVisible();
    expect(screen.getByText('PostHog')).toBeVisible();
    expect(screen.getByText(/étape d’onboarding/u)).toBeVisible();
    expect(
      screen.getByText(/preuve minimale pseudonymisée peut être conservée/u),
    ).toBeVisible();
    expect(screen.getByText('Stripe')).toBeVisible();
    expect(screen.getByText('Resend')).toBeVisible();
    expect(
      screen.getByText(/Données de paiement et d’abonnement Stripe/u),
    ).toBeVisible();
    expect(screen.queryByText('UptimeRobot')).toBeNull();
    expect(screen.getByText(/opposition, la limitation/u)).toBeVisible();
    expect(screen.getByText(/sauf prolongation permise/u)).toBeVisible();
    expect(archive).toContain(
      'Le responsable du traitement est Clément Patigny, entrepreneur individuel éditant le service Patriviz.',
    );
    expect(archive).not.toContain(
      'Le responsable du traitement est l’exploitant du service Patriviz.',
    );
    expect(archive).toContain('le respect d’obligations légales');
    expect(archive).toContain('clauses contractuelles types');
    expect(archive).toContain('accusé de réception de rétractation');
    expect(archive).toContain('cinq ans après la date de la déclaration');
    expect(archive).not.toContain('à configurer en production');
    expect(CURRENT_PRIVACY_VERSION).toBe('2026-09-12');
  });
});
