import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import SupportPage, { metadata } from './page';

jest.mock('./support-email-copy-button', () => ({
  SupportEmailCopyButton: ({ email }: { email: string }) => (
    <button type="button">Copier {email}</button>
  ),
}));

jest.mock('@/components/app/public-header-server', () => ({
  PublicHeaderServer: () => {
    const Link = jest.requireActual('next/link').default;

    return <Link href="/">Patriviz</Link>;
  },
}));

describe('SupportPage', () => {
  it('keeps support out of search indexing with a self-canonical URL', () => {
    expect(metadata.robots).toEqual({
      index: false,
      follow: true,
    });
    expect(metadata.alternates?.canonical).not.toBe('/');
    expect(metadata.alternates?.canonical).toBe('/support');
  });

  it('renders the support contact and safe email guidance', async () => {
    render(await SupportPage());

    expect(
      screen.getByRole('heading', { name: 'Contacter Patriviz' }),
    ).toBeVisible();
    expect(screen.getByRole('link', { name: /Patriviz/u })).toHaveAttribute(
      'href',
      '/',
    );
    expect(screen.getByText('clementpatigny.pro@gmail.com')).toBeVisible();
    expect(
      screen.getByRole('button', {
        name: 'Copier clementpatigny.pro@gmail.com',
      }),
    ).toBeVisible();
    expect(
      screen.getByRole('link', { name: 'Écrire au support' }),
    ).toHaveAttribute(
      'href',
      'mailto:clementpatigny.pro@gmail.com?subject=Demande%20support%20Patriviz',
    );
    expect(screen.getByText('Confidentialité et RGPD')).toBeVisible();
    expect(screen.getByText(/2 à 5 jours ouvrés/u)).toBeVisible();
    expect(screen.getByText('Informations utiles à inclure')).toBeVisible();
    expect(
      screen.getByText(/la page concernée, l’action tentée/u),
    ).toBeVisible();
    expect(
      screen.getByText(/plutôt que d’envoyer le fichier complet/u),
    ).toBeVisible();
    expect(screen.getByText('Perte d’accès')).toBeVisible();
    expect(
      screen.getByText('Nouveau compte requis pour le transfert'),
    ).toBeVisible();
    expect(
      screen.getByText(/depuis l’adresse e-mail du nouveau compte Patriviz/u),
    ).toBeVisible();
    expect(screen.getByText(/n’y ajoutez aucune donnée/u)).toBeVisible();
    expect(
      screen.getByText(/Le support vous demandera des éléments/u),
    ).toBeVisible();
    const sensitiveDataDescription = screen.getByText(
      /N’envoyez pas de mots de passe/u,
    );

    expect(sensitiveDataDescription).toBeVisible();
    expect(
      screen.getByText('Ne transmettez pas de données sensibles inutiles'),
    ).toHaveClass('text-red-800', 'dark:text-red-100');
    expect(sensitiveDataDescription).toHaveClass(
      'text-red-700',
      'dark:text-red-100/75',
    );
    expect(screen.getByText(/codes de connexion/u)).toBeVisible();
    expect(screen.getByText(/\[Sécurité\]/u)).toBeVisible();
  });
});
