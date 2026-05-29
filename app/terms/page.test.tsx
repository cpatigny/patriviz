import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';

import { CURRENT_TERMS_ARCHIVE_PATH } from '@/lib/legal/legal-documents';
import TermsPage from './page';

jest.mock('@/components/app/public-header-server', () => ({
  PublicHeaderServer: () => {
    const Link = jest.requireActual('next/link').default;

    return <Link href="/">Patriviz</Link>;
  },
}));

describe('TermsPage', () => {
  it('renders the current archived terms document', async () => {
    const archive = readFileSync(CURRENT_TERMS_ARCHIVE_PATH, 'utf8');

    render(await TermsPage());

    expect(
      screen.getByRole('heading', { name: 'Conditions d’utilisation' }),
    ).toBeVisible();
    expect(screen.getByRole('link', { name: /Patriviz/u })).toHaveAttribute(
      'href',
      '/',
    );
    expect(screen.getByText('Limites du service')).toBeVisible();
    expect(
      screen.getByText(/outil de suivi et de visualisation/u),
    ).toBeVisible();
    expect(
      screen.getByText(/ne constituent pas un conseil financier/u),
    ).toBeVisible();
    expect(
      screen.getByText(/consulter un professionnel qualifié/u),
    ).toBeVisible();
    expect(archive).toContain(
      'Vous restez responsable de vos décisions et pouvez consulter un professionnel qualifié avant toute décision engageante.',
    );
  });
});
