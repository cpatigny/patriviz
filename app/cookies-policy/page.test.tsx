import { render, screen } from '@testing-library/react';

import CookiesPolicyPage, { metadata } from './page';

jest.mock('@/components/app/public-header-server', () => ({
  PublicHeaderServer: () => <header>Header</header>,
}));

describe('CookiesPolicyPage', () => {
  it('renders the optional analytics cookie policy', async () => {
    render(await CookiesPolicyPage());

    expect(
      screen.getByRole('heading', {
        name: 'Politique relative aux cookies et autres traceurs',
      }),
    ).toBeTruthy();
    expect(screen.getByText('Version du 11 septembre 2026')).toBeTruthy();
    expect(screen.getByText(/PostHog Cloud EU/u)).toBeTruthy();
    expect(screen.getAllByText(/Google Ads/u).length).toBeGreaterThan(0);
    expect(screen.getByText(/création effective du compte/u)).toBeTruthy();
    expect(
      screen.getByText(/stockage local de votre navigateur/u),
    ).toBeTruthy();
    expect(screen.getByText(/étape d’onboarding/u)).toBeTruthy();
    expect(
      screen.getByText(/Gérer mes préférences de confidentialité/u),
    ).toBeTruthy();
  });

  it('keeps cookie policy pages out of search indexing with a self-canonical URL', () => {
    expect(metadata.robots).toEqual({
      index: false,
      follow: true,
    });
    expect(metadata.alternates?.canonical).not.toBe('/');
    expect(metadata.alternates?.canonical).toBe('/cookies-policy');
  });
});
