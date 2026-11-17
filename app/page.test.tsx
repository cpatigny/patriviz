import { render, screen } from '@testing-library/react';

import HomePage, { metadata } from './page';

jest.mock('@/components/auth/sign-in-button', () => ({
  SignInButton: ({ redirectTo }: { redirectTo: string }) => (
    <button data-redirect-to={redirectTo}>Continuer avec Google</button>
  ),
}));

describe('private entry', () => {
  it('offers only invited Google access and public legal documents', async () => {
    render(await HomePage());
    expect(screen.getByRole('heading', { name: /accès privé/i })).toBeVisible();
    expect(
      screen.getByRole('button', { name: /continuer avec google/i }),
    ).toHaveAttribute('data-redirect-to', '/dashboard');
    expect(
      screen.getByRole('link', { name: /conditions d’utilisation/i }),
    ).toHaveAttribute('href', '/terms');
    expect(
      screen.getByRole('link', { name: /politique de confidentialité/i }),
    ).toHaveAttribute('href', '/privacy-policy');
    expect(screen.queryByText(/4,99 €|6,99 €|tarifs|démo/iu)).toBeNull();
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });

  it('explains an access denial without exposing account details', async () => {
    render(
      await HomePage({
        searchParams: Promise.resolve({ error: 'AccessDenied' }),
      }),
    );
    expect(screen.getByRole('alert')).toHaveTextContent('n’est pas autorisée');
  });
});
