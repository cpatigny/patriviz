import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { AUTH_ERROR_CODES } from '@/lib/constants/auth-errors';

import HomePage from './page';

jest.mock('@/components/auth/sign-in-button', () => ({
  SignInButton: ({ className }: { className?: string }) => (
    <button className={className} type="button">
      Continuer avec Google
    </button>
  ),
}));

describe('HomePage', () => {
  it('renders the public landing page and primary sign-in CTA', async () => {
    render(await HomePage({ searchParams: Promise.resolve({}) }));

    expect(
      screen.getByRole('heading', { level: 1, name: 'Patriviz' }),
    ).toBeVisible();
    expect(screen.getAllByText('Continuer avec Google').length).toBeGreaterThan(
      0,
    );
    expect(screen.getByText('Pourquoi Patriviz')).toBeVisible();
    expect(screen.getAllByText('Offre').length).toBeGreaterThan(0);
  });

  it('shows the access error when Google sign-in is denied', async () => {
    render(
      await HomePage({
        searchParams: Promise.resolve({
          error: AUTH_ERROR_CODES.accessDenied,
        }),
      }),
    );

    expect(
      screen.getByText(
        'Ce compte Google n’est pas encore autorisé à accéder à Patriviz.',
      ),
    ).toBeVisible();
  });
});
