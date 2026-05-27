import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import TermsPage from './page';

jest.mock('@/components/app/public-header-server', () => ({
  PublicHeaderServer: () => {
    const Link = jest.requireActual('next/link').default;

    return <Link href="/">Patriviz</Link>;
  },
}));

describe('TermsPage', () => {
  it('renders the placeholder terms and service limitation notice', async () => {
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
  });
});
