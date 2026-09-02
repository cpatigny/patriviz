import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import NotFoundPage, { metadata } from './not-found';

jest.mock('@/components/app/public-header-server', () => ({
  PublicHeaderServer: () => {
    const Link = jest.requireActual('next/link').default;

    return <Link href="/">Patriviz</Link>;
  },
}));

describe('app not-found page', () => {
  it('declares noindex metadata without a homepage canonical', () => {
    expect(metadata.robots).toEqual({ index: false, follow: true });
    expect(metadata.alternates?.canonical).toBeUndefined();
  });

  it('renders the shared 404 state', async () => {
    render(await NotFoundPage());

    expect(screen.getByText('404')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Page non trouvée' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Désolé, la page que vous recherchez n’existe pas ou a été déplacée.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Retour à l’accueil' }),
    ).toHaveAttribute('href', '/');
  });
});
