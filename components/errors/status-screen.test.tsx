import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { StatusScreen } from './status-screen';

describe('StatusScreen', () => {
  it('renders the shared error presentation and home action', () => {
    render(
      <StatusScreen
        title="Une erreur est survenue"
        description="Un problème inattendu s’est produit."
      />,
    );

    const homeLink = screen.getByRole('link', { name: 'Retour à l’accueil' });

    expect(screen.getByRole('link', { name: 'Patriviz' })).toHaveAttribute(
      'href',
      '/',
    );
    expect(screen.getByRole('link', { name: 'Se connecter' })).toHaveAttribute(
      'href',
      '/login',
    );
    expect(
      screen.getByRole('link', { name: 'Commencer gratuitement' }),
    ).toHaveAttribute('href', '/login');
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Une erreur est survenue',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Un problème inattendu s’est produit.'),
    ).toBeInTheDocument();
    expect(homeLink).toHaveAttribute('href', '/');
    expect(homeLink.className).toContain(
      'bg-[var(--app-action-primary-surface)]',
    );
  });

  it('renders the numeric not-found visual when a code is provided', () => {
    render(
      <StatusScreen
        code="404"
        title="Page non trouvée"
        description="La page demandée est introuvable."
      />,
    );

    expect(screen.getByText('404')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Page non trouvée' }),
    ).toBeInTheDocument();
  });
});
