import { render, screen } from '@testing-library/react';

import HomePage, { metadata } from './page';

jest.mock('@/components/auth/sign-in-button', () => ({
  SignInButton: ({ redirectTo }: { redirectTo: string }) => (
    <button data-redirect-to={redirectTo}>Continuer avec Google</button>
  ),
}));

describe('private entry', () => {
  it('presents the product with fictional data and keeps access invitation-only', async () => {
    render(await HomePage());
    expect(
      screen.getByRole('heading', { name: 'Votre patrimoine, enfin lisible.' }),
    ).toBeVisible();
    expect(screen.getByText('Exemple fictif')).toBeVisible();
    expect(screen.getByText('Données fictives', { exact: true })).toBeVisible();
    expect(screen.getByText('Accès sur invitation')).toBeVisible();
    expect(
      screen.getByText('Connectez-vous avec l’adresse Google invitée.'),
    ).toBeVisible();
    expect(
      screen.getByRole('heading', { name: 'Patriviz en situation' }),
    ).toBeVisible();
    expect(
      screen.getByRole('link', { name: 'Explorer le tableau de bord' }),
    ).toHaveAttribute('href', '/demo');
    expect(
      screen.getByRole('link', { name: 'Parcourir les comptes' }),
    ).toHaveAttribute('href', '/demo/comptes');
    expect(
      screen.getByRole('link', { name: 'Ouvrir le PEA fictif' }),
    ).toHaveAttribute('href', '/demo/comptes/demo-pea');
    expect(
      screen.getByRole('link', { name: 'Explorer l’allocation' }),
    ).toHaveAttribute('href', '/demo?analysis=allocation');
    expect(
      screen.getByRole('link', { name: 'Ouvrir la démo' }),
    ).toHaveAttribute('href', '/demo');
    expect(
      screen.getByRole('link', { name: /explorer la démo/i }),
    ).toHaveAttribute('href', '/demo');
    expect(
      screen.getByRole('button', { name: /continuer avec google/i }),
    ).toHaveAttribute('data-redirect-to', '/dashboard');
    expect(
      screen.queryByRole('link', { name: /conditions d’utilisation/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: /politique de confidentialité/i }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/4,99 €|6,99 €|tarifs/iu)).toBeNull();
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
