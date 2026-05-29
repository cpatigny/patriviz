import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';

import { CURRENT_SUBSCRIPTION_TERMS_ARCHIVE_PATH } from '@/lib/legal/legal-documents';
import SubscriptionTermsPage from './page';

jest.mock('@/components/app/public-header-server', () => ({
  PublicHeaderServer: () => {
    const Link = jest.requireActual('next/link').default;

    return <Link href="/">Patriviz</Link>;
  },
}));

describe('SubscriptionTermsPage', () => {
  it('renders the current archived subscription terms document', async () => {
    const archive = readFileSync(
      CURRENT_SUBSCRIPTION_TERMS_ARCHIVE_PATH,
      'utf8',
    );

    render(await SubscriptionTermsPage());

    expect(
      screen.getByRole('heading', {
        name: 'Conditions d’abonnement et de vente',
      }),
    ).toBeVisible();
    expect(screen.getByRole('link', { name: /Patriviz/u })).toHaveAttribute(
      'href',
      '/',
    );
    expect(screen.getByText('Offres et quotas')).toBeVisible();
    expect(screen.getByText('Droit de rétractation')).toBeVisible();
    expect(screen.getByText('Médiation et litiges')).toBeVisible();
    expect(archive).toContain(
      'ce document constitue un draft V1 destiné à encadrer le lancement payant de Patriviz',
    );
  });
});
