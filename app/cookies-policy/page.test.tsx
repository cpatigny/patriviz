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
    expect(screen.getByText('Version du 17 juillet 2026')).toBeTruthy();
    expect(screen.getByText(/PostHog Cloud EU/u)).toBeTruthy();
    expect(
      screen.getByText(/stockage local de votre navigateur/u),
    ).toBeTruthy();
    expect(screen.getByText(/étape d’onboarding/u)).toBeTruthy();
    expect(
      screen.getByText(/Gérer mes préférences de confidentialité/u),
    ).toBeTruthy();
  });

  it('keeps cookie policy pages out of search indexing', () => {
    expect(metadata.robots).toEqual({
      index: false,
      follow: true,
    });
  });
});
