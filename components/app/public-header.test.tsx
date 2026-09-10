import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen, within } from '@testing-library/react';

import { APP_SHELL_COPY } from '@/lib/constants/navigation';

import { PublicHeader } from './public-header';

jest.mock('next/navigation', () => ({
  usePathname: () => '/',
}));

describe('PublicHeader', () => {
  it('renders marketing public navigation by default', () => {
    render(<PublicHeader />);

    expect(screen.getByRole('link', { name: /Patriviz/u })).toHaveAttribute(
      'href',
      '/',
    );
    expect(screen.getByRole('link', { name: 'Accueil' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(
      screen.getByRole('link', { name: 'Fonctionnalités' }),
    ).toHaveAttribute('href', '/#fonctionnalites');
    expect(screen.getByRole('link', { name: 'Tarifs' })).toHaveAttribute(
      'href',
      '/#tarifs',
    );
    expect(screen.getByRole('link', { name: 'Démo' })).toHaveAttribute(
      'href',
      '/demo',
    );
    expect(screen.getByRole('link', { name: 'Guides' })).toHaveAttribute(
      'href',
      '/suivi-patrimoine',
    );
    expect(
      screen.queryByRole('link', { name: 'Suivi de patrimoine' }),
    ).toBeNull();
    expect(
      screen.queryByRole('link', { name: 'Portefeuille bourse' }),
    ).toBeNull();
    expect(
      screen.queryByRole('link', { name: 'Sans connexion bancaire' }),
    ).toBeNull();
    expect(screen.queryByRole('link', { name: 'Support' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Se connecter' })).toHaveAttribute(
      'href',
      '/login',
    );
    expect(
      screen.getByRole('link', { name: 'Commencer gratuitement' }),
    ).toHaveAttribute('href', '/login');
    expect(
      screen.getByRole('button', { name: 'Ouvrir le menu public' }),
    ).toBeVisible();
    expect(
      screen.getAllByRole('button', {
        name: APP_SHELL_COPY.themeButtonLabel,
      }).length,
    ).toBeGreaterThan(0);
  });

  it('marks the home link active in the mobile menu on the landing page', () => {
    render(<PublicHeader />);

    fireEvent.click(
      screen.getByRole('button', { name: 'Ouvrir le menu public' }),
    );

    const dialog = screen.getByRole('dialog');
    expect(
      within(dialog).getByRole('link', { name: 'Accueil' }),
    ).toHaveAttribute('aria-current', 'page');
    expect(
      within(dialog).getByRole('link', { name: 'Portefeuille bourse' }),
    ).toHaveAttribute('href', '/suivi-portefeuille-bourse');
    expect(
      within(dialog).getByRole('link', { name: 'Sans connexion bancaire' }),
    ).toHaveAttribute('href', '/suivi-patrimoine-sans-connexion-bancaire');
    expect(
      within(dialog).getByRole('link', { name: 'Support' }),
    ).toHaveAttribute('href', '/support');
    expect(
      within(dialog).getByRole('link', { name: 'Commencer gratuitement' }),
    ).toHaveAttribute('href', '/login');
  });

  it('renders landing navigation links when requested', () => {
    render(<PublicHeader showLandingLinks />);

    expect(
      screen.getByRole('link', { name: 'Fonctionnalités' }),
    ).toHaveAttribute('href', '/#fonctionnalites');
    expect(screen.getByRole('link', { name: 'Démo' })).toHaveAttribute(
      'href',
      '/demo',
    );
    expect(screen.getByRole('link', { name: 'Guides' })).toHaveAttribute(
      'href',
      '/#usages',
    );
    expect(screen.getByRole('link', { name: 'Tarifs' })).toHaveAttribute(
      'href',
      '/#tarifs',
    );
    expect(
      screen.queryByRole('link', { name: 'Portefeuille bourse' }),
    ).toBeNull();
    expect(
      screen.queryByRole('link', { name: 'Sans connexion bancaire' }),
    ).toBeNull();
    expect(screen.getByRole('link', { name: 'Se connecter' })).toHaveAttribute(
      'href',
      '/login',
    );
    expect(screen.queryByRole('link', { name: 'Support' })).toBeNull();
  });

  it('renders injected authenticated navigation instead of public links', () => {
    render(
      <PublicHeader
        homeHref="/dashboard"
        authenticatedMenu={<a href="/dashboard">Tableau de bord</a>}
      />,
    );

    expect(screen.getByRole('link', { name: /Patriviz/u })).toHaveAttribute(
      'href',
      '/dashboard',
    );
    expect(
      screen.getByRole('link', { name: 'Tableau de bord' }),
    ).toHaveAttribute('href', '/dashboard');
    expect(screen.queryByRole('link', { name: 'Se connecter' })).toBeNull();
    expect(
      screen.queryByRole('link', { name: 'Commencer gratuitement' }),
    ).toBeNull();
  });
});
