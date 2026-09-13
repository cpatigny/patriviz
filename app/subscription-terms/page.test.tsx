import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';

import {
  CURRENT_SUBSCRIPTION_TERMS_ARCHIVE_PATH,
  CURRENT_SUBSCRIPTION_TERMS_VERSION,
} from '@/lib/legal/legal-documents';
import SubscriptionTermsPage, { metadata } from './page';

jest.mock('@/components/app/public-header-server', () => ({
  PublicHeaderServer: () => {
    const Link = jest.requireActual('next/link').default;

    return <Link href="/">Patriviz</Link>;
  },
}));

describe('SubscriptionTermsPage', () => {
  it('keeps subscription terms out of search indexing with a self-canonical URL', () => {
    expect(metadata.robots).toEqual({
      index: false,
      follow: true,
    });
    expect(metadata.alternates?.canonical).not.toBe('/');
    expect(metadata.alternates?.canonical).toBe('/subscription-terms');
  });

  it('renders the current archived subscription terms document', async () => {
    const archive = readFileSync(
      CURRENT_SUBSCRIPTION_TERMS_ARCHIVE_PATH,
      'utf8',
    );

    render(await SubscriptionTermsPage());

    expect(
      screen.getByRole('heading', {
        name: 'Conditions générales de vente',
      }),
    ).toBeVisible();
    expect(screen.getByRole('link', { name: /Patriviz/u })).toHaveAttribute(
      'href',
      '/',
    );
    expect(screen.getByText('Offres et quotas')).toBeVisible();
    expect(
      screen.getByText(/plafonds techniques de protection du service/u),
    ).toBeVisible();
    expect(screen.getByText('Droit de rétractation')).toBeVisible();
    expect(
      screen.getByText(
        `Version du ${formatFrenchLegalVersion(CURRENT_SUBSCRIPTION_TERMS_VERSION)}`,
      ),
    ).toBeVisible();
    expect(screen.getByText('Médiation et litiges')).toBeVisible();
    expect(screen.getByText('CM2C')).toBeVisible();
    expect(archive).toContain(
      'Les présentes Conditions générales de vente décrivent les conditions commerciales applicables aux offres payantes de Patriviz.',
    );
    expect(archive).toContain('| Pro       | 100');
    expect(archive).toContain('| Essentiel | 4,99 € par mois | 48 € par an |');
    expect(archive).toContain('| Pro       | 6,99 € par mois | 69 € par an |');
    expect(archive).toContain('délai légal de 14 jours calendaires');
    expect(archive).toContain('https://www.cm2c.net/declarer-un-litige.php');
    expect(archive).not.toContain('draft V1');
    expect(archive).not.toContain('mise en production payante');
    expect(archive).toContain('/settings/billing/withdrawal');
    expect(archive).toContain('14 jours calendaires');
    expect(archive).toContain('prix réellement payé');
    expect(archive).toContain('Modèle de formulaire de rétractation');
    expect(archive).toContain('14 jours à compter de la date');
    expect(CURRENT_SUBSCRIPTION_TERMS_VERSION).toBe('2026-09-12');
  });
});

function formatFrenchLegalVersion(version: string) {
  return new Date(`${version}T00:00:00.000Z`).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
    year: 'numeric',
  });
}
