import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { ErrorScreen } from './error-screen';

describe('ErrorScreen', () => {
  it('renders the shared error presentation and home action', () => {
    render(
      <ErrorScreen
        title="Une erreur est survenue"
        description="Un problème inattendu s’est produit."
      />,
    );

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Une erreur est survenue',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Un problème inattendu s’est produit.'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Retour à l’accueil' }),
    ).toHaveAttribute('href', '/');
  });
});
