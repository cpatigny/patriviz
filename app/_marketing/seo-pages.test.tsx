import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { buildSeoPageMetadata, SEO_PAGES, SeoLandingPage } from './seo-pages';

jest.mock('@/components/app/public-header-server', () => ({
  PublicHeaderServer: () => <div data-testid="public-header" />,
}));

describe('SeoLandingPage', () => {
  it('renders configured visual layouts for every SEO page', async () => {
    const pageKeys = Object.keys(SEO_PAGES) as Array<keyof typeof SEO_PAGES>;

    for (const pageKey of pageKeys) {
      const { container, unmount } = render(await SeoLandingPage({ pageKey }));

      expect(
        container.querySelector(
          `[data-seo-layout="${SEO_PAGES[pageKey].layout}"]`,
        ),
      ).not.toBeNull();

      unmount();
    }
  });

  it('renders the no-bank-connection positioning without optional-bank wording', async () => {
    render(await SeoLandingPage({ pageKey: 'noBankConnectionWealthTracking' }));

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Suivez votre patrimoine sans connecter vos comptes.',
      }),
    ).toBeVisible();
    expect(screen.getByText('Pas de connexion bancaire')).toBeVisible();
    expect(screen.getByText('Pas de récupération automatique')).toBeVisible();
    expect(
      screen.getByText(/Patriviz ne demande pas d’identifiants bancaires/u),
    ).toBeVisible();
    expect(screen.getByText('Continuer la lecture')).toBeVisible();
    expect(
      screen.getByRole('link', { name: 'Voir le suivi manuel' }),
    ).toHaveAttribute('href', '/suivi-patrimoine-manuel');
    expect(
      screen.queryByRole('link', { name: 'Contacter le support' }),
    ).toBeNull();
    expect(
      screen.queryByRole('link', {
        name: /Sans connexion bancaire/u,
      }),
    ).toBeNull();
    expect(
      screen.getByRole('link', { name: /Suivi de patrimoine manuel/u }),
    ).toHaveAttribute('href', '/suivi-patrimoine-manuel');
    expect(
      screen.getByRole('link', { name: /Alternative à Excel/u }),
    ).toHaveAttribute('href', '/alternative-excel-suivi-patrimoine');
    expect(screen.queryByText(/connexion bancaire obligatoire/u)).toBeNull();
    expect(screen.queryByText(/connexion bancaire optionnelle/u)).toBeNull();
  });

  it('builds canonical metadata for SEO pages', () => {
    expect(buildSeoPageMetadata(SEO_PAGES.manualWealthTracking)).toMatchObject({
      alternates: {
        canonical: '/suivi-patrimoine-manuel',
      },
      description:
        'Patriviz aide à suivre son patrimoine manuellement, avec saisie contrôlée, imports CSV, correction des données et mise à jour à son rythme.',
      title: 'Suivi patrimoine manuel',
    });
    expect(buildSeoPageMetadata(SEO_PAGES.peaTracking)).toMatchObject({
      title: 'Suivi PEA sans connexion bancaire',
    });
    expect(buildSeoPageMetadata(SEO_PAGES.assuranceVieTracking)).toMatchObject({
      title: 'Suivi assurance-vie manuel',
    });
    expect(buildSeoPageMetadata(SEO_PAGES.ctoTracking)).toMatchObject({
      title: 'Suivi CTO et compte-titres',
    });
    expect(buildSeoPageMetadata(SEO_PAGES.capitalGainsTracking)).toMatchObject({
      title: 'Suivi des plus-values',
    });
  });

  it('keeps page angles editorially distinct', async () => {
    render(await SeoLandingPage({ pageKey: 'wealthTracking' }));

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Un suivi de patrimoine clair, consolidé et maîtrisé.',
      }),
    ).toBeVisible();
    expect(
      screen.getAllByText(/PEA, CTO, assurance-vie, crypto, épargne salariale/u)
        .length,
    ).toBeGreaterThan(0);
    expect(
      screen.getByText(/Répartition, performance et fiscalité estimée/u),
    ).toBeVisible();
  });

  it('renders long-tail pages with clear user-facing wording', async () => {
    render(await SeoLandingPage({ pageKey: 'peaTracking' }));

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Suivez votre PEA sans connecter votre courtier.',
      }),
    ).toBeVisible();
    expect(
      screen.getByText(/Le PEA peut vite devenir difficile à relire/u),
    ).toBeVisible();
    expect(
      screen.getByRole('link', { name: 'Voir le suivi sans connexion' }),
    ).toHaveAttribute('href', '/suivi-patrimoine-sans-connexion-bancaire');
    expect(screen.queryByText(/API/u)).toBeNull();
    expect(screen.queryByText(/architecture/u)).toBeNull();
  });

  it('uses specific bottom-link descriptions instead of repeated generic copy', async () => {
    render(await SeoLandingPage({ pageKey: 'excelAlternativeWealthTracking' }));

    expect(
      screen.getByText(
        'Voir comment regrouper PEA, CTO, assurance-vie, crypto et épargne salariale dans une vue consolidée.',
      ),
    ).toBeVisible();
    expect(
      screen.getByText(
        'Comprendre la saisie contrôlée, les imports CSV et les corrections possibles.',
      ),
    ).toBeVisible();
    expect(
      screen.queryByText(
        'Explorer cette façon de suivre votre patrimoine avec Patriviz.',
      ),
    ).toBeNull();
  });
});
