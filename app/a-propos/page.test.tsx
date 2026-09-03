import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { SCHEMA_ENTITY_IDS } from '@/lib/seo/schema-entities';

import AboutPage, { metadata } from './page';

jest.mock('@/components/app/public-header-server', () => ({
  PublicHeaderServer: () => <div data-testid="public-header" />,
}));

describe('AboutPage', () => {
  it('explains Patriviz ownership, editorial method, and limits clearly', async () => {
    render(await AboutPage());

    expect(metadata.title).toBe(
      'À propos de Patriviz : création et méthode éditoriale',
    );
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Patriviz aide à suivre son patrimoine sans connecter ses comptes.',
      }),
    ).toBeVisible();
    expect(screen.getByText('Pas de connexion bancaire')).toBeVisible();
    expect(screen.getByText('Pas de conseil personnalisé')).toBeVisible();
    expect(
      screen.getByText(/Clément Patigny, créateur de Patriviz/u),
    ).toBeVisible();
    expect(screen.getByText(/sources officielles exactes/u)).toBeVisible();
    expect(
      screen.getByRole('link', {
        name: 'Signaler une correction ou contacter le support',
      }),
    ).toHaveAttribute('href', '/support');
    expect(document.body).not.toHaveTextContent('conseiller financier');
    expect(document.body).not.toHaveTextContent('expert financier');
    expect(
      document.querySelector('script[type="application/ld+json"]'),
    ).toHaveTextContent('AboutPage');
  });

  it('identifies Patriviz through its creator without unsupported origin claims', async () => {
    render(await AboutPage());

    expect(
      screen.getByText(
        /Patriviz est créé et développé par Clément Patigny, créateur de Patriviz/u,
      ),
    ).toBeVisible();
    expect(document.body).not.toHaveTextContent('construit et édité en France');
    expect(document.body).not.toHaveTextContent('indépendant');
  });

  it('describes the page as being about the Patriviz organization without ratings or reviews', async () => {
    render(await AboutPage());

    const jsonLd = JSON.parse(
      document.querySelector('script[type="application/ld+json"]')
        ?.textContent ?? '',
    ) as { '@graph': Array<Record<string, unknown>> };
    const graph = jsonLd['@graph'];
    const aboutPage = graph.find((node) => node['@type'] === 'AboutPage');
    const organization = graph.find((node) => node['@type'] === 'Organization');

    expect(aboutPage).toMatchObject({
      about: { '@id': SCHEMA_ENTITY_IDS.organization },
    });
    expect(organization).toMatchObject({
      '@id': SCHEMA_ENTITY_IDS.organization,
    });
    expect(organization).not.toHaveProperty('aggregateRating');
    expect(organization).not.toHaveProperty('review');
  });
});
