import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import LegalNoticePage from './page';

jest.mock('@/components/app/public-header-server', () => ({
  PublicHeaderServer: () => {
    const Link = jest.requireActual('next/link').default;

    return <Link href="/">Patriviz</Link>;
  },
}));

describe('LegalNoticePage', () => {
  it('renders the legal notice placeholder', async () => {
    render(await LegalNoticePage());

    expect(
      screen.getByRole('heading', { name: 'Mentions légales' }),
    ).toBeVisible();
    expect(
      screen.getByText(/complétée avant le lancement public/u),
    ).toBeVisible();
    expect(screen.getByText('Éditeur')).toBeVisible();
  });
});
