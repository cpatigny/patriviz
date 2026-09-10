import { describe, expect, it } from '@jest/globals';
import { fireEvent, render, screen, within } from '@testing-library/react';

import { APP_ROUTES } from '@/lib/constants/routes';
import { SCHEMA_ENTITY_IDS } from '@/lib/seo/schema-entities';

import HomePage, { metadata } from './page';
import { LANDING_PREVIEW } from './_marketing/landing-preview-data';

const captureAnalyticsEventMock = jest.fn();

jest.mock('@/lib/analytics/client', () => ({
  ...jest.requireActual('@/lib/analytics/client'),
  captureAnalyticsEvent: (...args: unknown[]) =>
    captureAnalyticsEventMock(...args),
}));

jest.mock('@/components/app/public-header-server', () => ({
  PublicHeaderServer: ({
    showLandingLinks,
  }: {
    showLandingLinks?: boolean;
  }) => {
    const Link = jest.requireActual('next/link').default;

    return (
      <nav>
        {showLandingLinks ? (
          <>
            <Link href="/#fonctionnalites">Fonctionnalités</Link>
            <Link href="/demo">Démo</Link>
            <Link href="/#usages">Guides</Link>
            <Link href="/#tarifs">Tarifs</Link>
          </>
        ) : null}
        <Link href="/login">Connexion</Link>
      </nav>
    );
  },
}));

describe('HomePage', () => {
  beforeEach(() => {
    captureAnalyticsEventMock.mockClear();
  });

  it('explains the same financial story and links to its guides and pricing', async () => {
    render(await HomePage());
    const proof = screen.getByRole('region', {
      name: 'Votre patrimoine augmente. Mais grâce à quoi ?',
    });
    expect(within(proof).getByText('Apports nets externes')).toBeVisible();
    expect(within(proof).getByText('Gains')).toBeVisible();
    expect(
      within(proof).getByText('Cette variation se compose de :'),
    ).toHaveClass('lg:hidden');
    expect(
      within(proof).getByText(/transfert entre vos comptes/i),
    ).toBeVisible();
    expect(
      screen.getByRole('table', { name: /PEA fictif/i }),
    ).toHaveTextContent(/79\s?600 €/u);
    expect(
      screen.getByRole('list', { name: 'Démarrer progressivement' }),
    ).toHaveTextContent('situation actuelle');
    expect(document.querySelector('#tarifs')).toBeInTheDocument();
    expect(document.querySelector('#usages')).toBeInTheDocument();
    expect(document.querySelector('#fonctionnalites')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Comprendre les calculs' }),
    ).toHaveAttribute('href', '/methode-calculs');
    expect(
      screen.getByRole('link', { name: 'Le guide du PEA' }),
    ).toHaveAttribute('href', '/suivi-pea');
  });

  it('reconciles the fictitious flows, account allocation and chart endpoints', () => {
    expect(
      LANDING_PREVIEW.opening +
        LANDING_PREVIEW.externalAdditions +
        LANDING_PREVIEW.gain,
    ).toBe(LANDING_PREVIEW.ending);
    expect(
      LANDING_PREVIEW.allocation.reduce(
        (total, account) => total + account.value,
        0,
      ),
    ).toBe(LANDING_PREVIEW.ending);
    expect(LANDING_PREVIEW.points[0].value).toBe(LANDING_PREVIEW.opening);
    expect(LANDING_PREVIEW.points.at(-1)?.value).toBe(LANDING_PREVIEW.ending);
  });
  it('offers signup and a demo beside an explicitly fictitious, reconciled preview', async () => {
    render(await HomePage());

    const hero = screen.getByRole('region', {
      name: 'Votre patrimoine, enfin lisible.',
    });
    expect(
      within(hero).getByRole('link', { name: 'Commencer gratuitement' }),
    ).toHaveAttribute('href', APP_ROUTES.login);
    const signupLink = within(hero).getByRole('link', {
      name: 'Commencer gratuitement',
    });
    const demoLink = within(hero).getByRole('link', {
      name: 'Essayer la démo',
    });
    expect(demoLink).toHaveAttribute('href', APP_ROUTES.demo);
    expect(signupLink).toHaveClass('py-4', 'sm:py-5');
    expect(demoLink).toHaveClass('py-4', 'sm:py-5');
    expect(within(hero).getByText(/^exemple fictif$/i)).toBeVisible();
    expect(within(hero).getByText(/116\s?000 € au 15 mai 2024/u)).toBeVisible();
    expect(
      within(hero).getByText(/10\s?000 € d’apports nets externes/u),
    ).toBeVisible();
    expect(within(hero).getByText(/2\s?400 € de gains/u)).toBeVisible();
    expect(within(hero).getByText(/128\s?400 € au 15 mai 2025/u)).toBeVisible();
    expect(
      within(hero).getByRole('table', { name: 'Valeurs de l’exemple fictif' }),
    ).toHaveTextContent('15 mai 2024');
    expect(
      within(hero).getByRole('list', { name: 'Répartition par compte' }),
    ).toHaveTextContent(/79\s?600 €.*35\s?800 €.*13\s?000 €/u);
  });

  it('keeps the hero signup and demo analytics semantics', async () => {
    render(await HomePage());
    const hero = screen.getByRole('region', {
      name: 'Votre patrimoine, enfin lisible.',
    });

    fireEvent.click(
      within(hero).getByRole('link', { name: 'Commencer gratuitement' }),
    );
    fireEvent.click(
      within(hero).getByRole('link', { name: 'Essayer la démo' }),
    );

    expect(captureAnalyticsEventMock.mock.calls).toEqual(
      expect.arrayContaining([
        ['signup_started', { pathname: '/login', source: 'landing' }],
        [
          'public_action_clicked',
          {
            action: 'signup_clicked',
            destination_pathname: '/login',
            pathname: '/login',
            source: 'landing',
          },
        ],
        [
          'public_action_clicked',
          {
            action: 'cta_clicked',
            destination_pathname: '/demo',
            pathname: '/',
            source: 'landing',
          },
        ],
      ]),
    );
  });

  it('declares a clear search title for the landing page', () => {
    expect(metadata.title).toBe(
      'Suivi de patrimoine manuel sans connexion bancaire',
    );
    expect(metadata.description).toBe(
      'Suivez PEA, assurance-vie, CTO, crypto et autres comptes dans un tableau de bord clair, sans connecter vos comptes financiers.',
    );
  });

  it('links its website and application entities to the Patriviz organization', async () => {
    render(await HomePage());

    const jsonLd = JSON.parse(
      document.querySelector('script[type="application/ld+json"]')
        ?.textContent ?? '',
    ) as { '@graph': Array<Record<string, unknown>> };
    const graph = jsonLd['@graph'];
    const website = graph.find((node) => node['@type'] === 'WebSite');
    const software = graph.find(
      (node) => node['@type'] === 'SoftwareApplication',
    );

    expect(website).toMatchObject({
      '@id': SCHEMA_ENTITY_IDS.website,
      publisher: { '@id': SCHEMA_ENTITY_IDS.organization },
    });
    expect(software).toMatchObject({
      '@id': SCHEMA_ENTITY_IDS.software,
      publisher: { '@id': SCHEMA_ENTITY_IDS.organization },
    });
    expect(software).not.toHaveProperty('aggregateRating');
    expect(software).not.toHaveProperty('review');
  });

  it('renders the public landing page and primary sign-in CTA', async () => {
    render(await HomePage());

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Votre patrimoine, enfin lisible.',
      }),
    ).toBeVisible();
    expect(
      screen.getByText(
        /PEA, assurance-vie, CTO, crypto : réunissez vos placements/u,
      ),
    ).toBeVisible();
    expect(
      screen.getAllByRole('link', { name: 'Commencer gratuitement' }).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getByRole('link', { name: 'Essayer la démo' }),
    ).toHaveAttribute('href', '/demo');
    expect(screen.getByRole('link', { name: 'Voir la démo' })).toHaveAttribute(
      'href',
      '/demo',
    );
    expect(screen.getAllByText('Connexion').length).toBeGreaterThan(0);
    expect(
      screen.getByText('Pas d’identifiants bancaires demandés'),
    ).toBeVisible();
    expect(
      screen.getByText(
        'Export et suppression du compte depuis l’espace utilisateur',
      ),
    ).toBeVisible();
    expect(screen.getAllByText('Tarifs').length).toBeGreaterThan(0);
    expect(screen.getByText('Essentiel')).toBeVisible();
    expect(screen.getByText('0 €')).toBeVisible();
    expect(screen.getByText('4,99 €')).toBeVisible();
    expect(screen.getByText('6,99 €')).toBeVisible();
    expect(screen.getByText('ou 48 € / an')).toBeVisible();
    expect(screen.getByText('soit 4 € / mois')).toBeVisible();
    expect(screen.getByText('ou 69 € / an')).toBeVisible();
    expect(screen.getByText('soit 5,75 € / mois')).toBeVisible();
    expect(screen.getByText('10 valorisations')).toBeVisible();
    expect(screen.getByText('10 supports')).toBeVisible();
    expect(screen.getByText('50 opérations')).toBeVisible();
    expect(screen.getByText('100 données fiscales manuelles')).toBeVisible();
    expect(screen.getByText(/10\s?000 valorisations/u)).toBeVisible();
    expect(
      screen.getAllByText('Imports CSV portefeuille et fiscaux').length,
    ).toBeGreaterThan(0);
    expect(
      screen.getByRole('listitem', {
        name: 'Non inclus : Imports CSV',
      }),
    ).toBeVisible();
    expect(
      screen.getByRole('link', { name: 'Choisir Essentiel' }),
    ).toHaveAttribute(
      'href',
      '/login?next=%2Fcheckout%2Fplan&interval=annual&plan=ESSENTIAL',
    );
    expect(screen.getByRole('link', { name: 'Choisir Pro' })).toHaveAttribute(
      'href',
      '/login?next=%2Fcheckout%2Fplan&interval=annual&plan=PRO',
    );
    expect(
      screen.getByText(
        /Saisie manuelle incluse\. Imports CSV avec Essentiel ou Pro\./u,
      ),
    ).toBeVisible();
    expect(screen.getByText('Avant de commencer')).toBeVisible();
    expect(
      screen.getByText('Je ne veux pas connecter mes comptes financiers.'),
    ).toBeVisible();
    expect(screen.getByText('J’ai déjà un fichier Excel.')).toBeVisible();
    expect(
      screen.getByText('Je n’ai pas envie de tout ressaisir.'),
    ).toBeVisible();
    expect(
      document.querySelector('script[type="application/ld+json"]'),
    ).toHaveTextContent('SoftwareApplication');
    expect(
      document.querySelector('script[type="application/ld+json"]'),
    ).toHaveTextContent('WebSite');
    expect(screen.getByText('Patrimoine total')).toBeVisible();
    expect(screen.queryByText(/YTD/u)).toBeNull();
    expect(screen.queryByText('Dernières saisies')).toBeNull();
    expect(screen.queryByText('Données fiscales')).toBeNull();
    expect(screen.queryByText('À jour')).toBeNull();
    expect(screen.queryByText('Patrimoine suivi')).toBeNull();
    expect(screen.queryByText('Comptes actifs')).toBeNull();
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
      screen
        .getAllByRole('link', { name: 'Connexion' })
        .every((link) => link.getAttribute('href') === '/login'),
    ).toBe(true);
    expect(
      screen.getByRole('link', { name: /Suivi de patrimoine manuel/u }),
    ).toHaveAttribute('href', '/suivi-patrimoine-manuel');
    expect(
      screen.getByRole('link', { name: /Sans connexion bancaire/u }),
    ).toHaveAttribute('href', '/suivi-patrimoine-sans-connexion-bancaire');
    expect(
      screen.getByRole('link', { name: /Alternative à Excel/u }),
    ).toHaveAttribute('href', '/alternative-excel-suivi-patrimoine');
    expect(
      screen.getByRole('link', { name: /Suivi portefeuille bourse/u }),
    ).toHaveAttribute('href', '/suivi-portefeuille-bourse');
  });
});
