import { describe, expect, it } from '@jest/globals';
import { render, screen, within } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { APP_ROUTES } from '@/lib/constants/routes';
import type { SeoPageConfig, SeoPageSection } from './seo-page-content';
import { SeoSectionBody } from './seo-shared-sections';

import {
  buildSeoPageMetadata,
  SEO_CLUSTER_ROUTES,
  SEO_PAGES,
  SeoLandingPage,
} from './seo-pages';

jest.mock('@/components/app/public-header-server', () => ({
  PublicHeaderServer: () => <div data-testid="public-header" />,
}));

const pageKeys = Object.keys(SEO_PAGES) as Array<keyof typeof SEO_PAGES>;
const knownSeoRoutes = new Set<string>([
  ...Object.values(SEO_PAGES).map((page) => page.canonicalPath),
  APP_ROUTES.calculationMethod,
  APP_ROUTES.performancePortfolioCalculator,
  APP_ROUTES.modifiedDietzCalculator,
  APP_ROUTES.xirrPortfolioCalculator,
  APP_ROUTES.twrCalculator,
]);

describe('SeoLandingPage', () => {
  it('puts Excel signup and demo actions before the comparison with plan eligibility', async () => {
    render(await SeoLandingPage({ pageKey: 'excelAlternativeWealthTracking' }));
    const signupLinks = screen.getAllByRole('link', {
      name: 'Essayer une alternative à Excel',
    });
    expect(signupLinks).toHaveLength(2);
    expect(signupLinks[0]).toHaveAttribute('href', APP_ROUTES.login);
    const table = screen.getByRole('table', {
      name: 'Comparer les usages : Excel et Patriviz',
    });
    expect(
      signupLinks[0]!.compareDocumentPosition(table) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      screen.getAllByText(/Imports CSV avec Essentiel ou Pro\./u).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByText(/1 compte gratuit, sans carte bancaire\./u).length,
    ).toBeGreaterThan(0);
  });

  it('gives the dashboard guide distinct demo and signup actions', async () => {
    render(await SeoLandingPage({ pageKey: 'wealthDashboard' }));
    for (const [name, destination] of [
      ['Explorer le tableau de bord', APP_ROUTES.demo],
      ['Créer mon tableau de bord', APP_ROUTES.login],
    ] as const) {
      const links = screen.getAllByRole('link', { name });
      expect(links).toHaveLength(2);
      for (const link of links)
        expect(link).toHaveAttribute('href', destination);
    }
  });

  it('shows CSV eligibility in the introduction before the import instructions', async () => {
    render(await SeoLandingPage({ pageKey: 'portfolioCsvImport' }));
    const notice = screen.getByText('Imports CSV avec Essentiel ou Pro.');
    expect(
      notice.compareDocumentPosition(
        screen.getByRole('navigation', { name: 'Dans ce guide' }),
      ) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('keeps a material source inside its owning section', () => {
    const sections: readonly SeoPageSection[] = [
      {
        body: 'Cette section présente les règles applicables aux matériaux.',
        label: 'Règles',
        sources: [
          {
            href: 'https://www.amf-france.org/fr/espace-epargnants',
            label: 'AMF : informations pour les épargnants',
          },
        ],
        title: 'Règles applicables aux matériaux',
      },
      {
        body: 'Cette section voisine présente le comportement de Patriviz.',
        label: 'Patriviz',
        title: 'Comportement Patriviz',
      },
    ];

    render(
      <div>
        {sections.map((section) => (
          <section
            key={section.title}
            aria-labelledby={`heading-${section.label}`}
          >
            <h3 id={`heading-${section.label}`}>{section.title}</h3>
            <SeoSectionBody section={section} />
          </section>
        ))}
      </div>,
    );

    const materialHeading = screen.getByRole('heading', {
      name: 'Règles applicables aux matériaux',
    });
    const materialSection = materialHeading.closest('section');
    const neighboringSection = screen
      .getByRole('heading', { name: 'Comportement Patriviz' })
      .closest('section');

    expect(materialSection).not.toBeNull();
    expect(neighboringSection).not.toBeNull();
    expect(
      within(materialSection!).getByRole('link', {
        name: 'AMF : informations pour les épargnants',
      }),
    ).toHaveAttribute(
      'href',
      'https://www.amf-france.org/fr/espace-epargnants',
    );
    expect(
      within(neighboringSection!).queryByRole('link', {
        name: 'AMF : informations pour les épargnants',
      }),
    ).toBeNull();
  });

  it('explains assurance-vie contracts and CTO operations next to their own examples', async () => {
    const av = render(
      await SeoLandingPage({ pageKey: 'assuranceVieTracking' }),
    );
    expect(screen.getByText('Valeur des supports')).toBeVisible();
    expect(
      screen.getByRole('heading', { name: 'Fonds euros et unités de compte' }),
    ).toBeVisible();
    expect(
      screen.getByRole('heading', { name: 'Versements et arbitrages' }),
    ).toBeVisible();
    av.unmount();
    render(await SeoLandingPage({ pageKey: 'ctoTracking' }));
    expect(
      screen.getByRole('heading', { name: 'Achats, ventes et dividendes' }),
    ).toBeVisible();
  });
  it('compares tasks side by side with named table headers', async () => {
    render(await SeoLandingPage({ pageKey: 'excelAlternativeWealthTracking' }));
    const table = screen.getByRole('table', {
      name: 'Comparer les usages : Excel et Patriviz',
    });
    expect(
      within(table).getByRole('columnheader', { name: 'Excel / Sheets' }),
    ).toBeVisible();
    expect(
      within(table).getByRole('columnheader', { name: 'Patriviz' }),
    ).toBeVisible();
    expect(
      within(table).getByRole('rowheader', { name: 'Personnalisation' }),
    ).toBeVisible();
  });

  it.each(['manualWealthTracking', 'noBankConnectionWealthTracking'] as const)(
    'leads %s with an ordered data-entry process',
    async (pageKey) => {
      render(await SeoLandingPage({ pageKey }));
      const steps = screen.getByRole('list', { name: 'Parcours de suivi' });
      expect(steps.tagName).toBe('OL');
      expect(
        within(steps).getAllByRole('listitem').length,
      ).toBeGreaterThanOrEqual(3);
    },
  );

  it.each(['portfolioCsvImport', 'capitalGainsTracking'] as const)(
    'links %s article navigation to every real section',
    async (pageKey) => {
      const { container } = render(await SeoLandingPage({ pageKey }));
      const navigation = screen.getByRole('navigation', {
        name: 'Dans ce guide',
      });
      const links = within(navigation).getAllByRole('link');
      expect(links).toHaveLength(SEO_PAGES[pageKey].primarySections.length);
      for (const link of links) {
        const target = container.querySelector(link.getAttribute('href')!);
        expect(target).not.toBeNull();
        expect(target).toHaveTextContent(link.textContent!);
      }
    },
  );

  it('preserves every topic, related destination and visible FAQ in JSON-LD across all SEO pages', async () => {
    for (const pageKey of pageKeys) {
      const config: SeoPageConfig = SEO_PAGES[pageKey];
      const { container, unmount } = render(await SeoLandingPage({ pageKey }));
      for (const section of config.primarySections) {
        expect(
          screen.getByRole('heading', { name: section.title }),
        ).toBeVisible();
        expect(screen.getByText(section.body)).toBeVisible();
        for (const item of section.items ?? [])
          expect(screen.getByText(item)).toBeVisible();
      }
      for (const link of config.relatedLinks)
        expect(
          container.querySelector(`a[href="${link.href}"]`),
        ).not.toBeNull();
      const jsonLd = JSON.parse(
        container.querySelector('script[type="application/ld+json"]')!
          .textContent!,
      );
      const faq = jsonLd['@graph'].find(
        (node: { '@type': string }) => node['@type'] === 'FAQPage',
      );
      expect(faq.mainEntity).toHaveLength(config.faq.length);
      for (const question of faq.mainEntity) {
        expect(
          screen.getByRole('heading', { name: question.name }),
        ).toBeVisible();
        expect(screen.getByText(question.acceptedAnswer.text)).toBeVisible();
      }
      unmount();
    }
  });

  it('makes the PEA example readable as positions with coherent totals and existing-account onboarding', async () => {
    render(await SeoLandingPage({ pageKey: 'peaTracking' }));
    const table = screen.getByRole('table', {
      name: 'Exemple fictif de positions PEA',
    });
    expect(
      within(table).getByRole('columnheader', { name: 'Support' }),
    ).toBeVisible();
    expect(
      within(table).getByRole('row', { name: /ETF Monde 18 000 € \+3 000 €/u }),
    ).toBeVisible();
    expect(
      within(table).getByRole('row', { name: /ETF Europe 8 400 € \+900 €/u }),
    ).toBeVisible();
    expect(
      within(table).getByRole('row', {
        name: /Actions françaises 6 000 € \+500 €/u,
      }),
    ).toBeVisible();
    expect(screen.getByText('32 400 €')).toBeVisible();
    expect(screen.getByText('28 000 €')).toBeVisible();
    expect(screen.getByText('+4 400 €')).toBeVisible();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Votre PEA, au-delà du solde.',
    );
    expect(
      screen.getByText(
        'Titres, versements et plus-values : suivez votre PEA sans connexion bancaire.',
      ),
    ).toBeVisible();
    expect(
      screen.getByText(/Le coût des titres n’est pas un versement/u),
    ).toBeVisible();
    expect(
      screen.getByText(/ni encaissée ni une performance annuelle/u),
    ).toBeVisible();
    expect(
      screen.getByText(
        /Le résultat réalisé porte sur les ventes dont les données sont suffisantes/u,
      ),
    ).toBeVisible();
    expect(
      screen.getByText(
        /Les liquidités peuvent être suivies comme une position/u,
      ),
    ).toBeVisible();
    expect(
      screen.getByRole('heading', { name: 'Votre PEA existe déjà ?' }),
    ).toBeVisible();
    expect(
      screen.getByText(/Ajoutez votre compte existant dans Patriviz/u),
    ).toBeVisible();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    const editorial = screen.getByRole('complementary', {
      name: 'Informations éditoriales',
    });
    expect(editorial).toHaveTextContent('Publié et maintenu par Patriviz');
    expect(
      screen.getByRole('heading', { level: 1 }).parentElement,
    ).toContainElement(editorial);
    for (const item of SEO_PAGES.peaTracking.faq) {
      expect(
        screen.getByRole('heading', { name: item.question }),
      ).toBeVisible();
      expect(screen.getByText(item.answer)).toBeVisible();
    }
    expect(
      screen.getByRole('link', { name: 'Commencer le suivi de mon PEA' }),
    ).toHaveAttribute('href', APP_ROUTES.login);
  });
  it('renders every configured SEO page with one H1 and its selected layout', async () => {
    for (const pageKey of pageKeys) {
      const { container, unmount } = render(await SeoLandingPage({ pageKey }));
      const config = SEO_PAGES[pageKey];

      expect(container.querySelectorAll('h1')).toHaveLength(1);
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
        pageKey === 'peaTracking'
          ? 'Votre PEA, au-delà du solde.'
          : config.hero.title,
      );
      expect(
        container.querySelector(`[data-seo-layout="${config.layout}"]`),
      ).not.toBeNull();

      unmount();
    }
  });

  it('builds unique metadata for every SEO page', () => {
    const metadata = pageKeys.map((pageKey) =>
      buildSeoPageMetadata(SEO_PAGES[pageKey]),
    );

    expect(new Set(metadata.map((entry) => entry.title)).size).toBe(
      metadata.length,
    );
    expect(new Set(metadata.map((entry) => entry.description)).size).toBe(
      metadata.length,
    );
    expect(metadata.map((entry) => entry.alternates?.canonical)).toEqual(
      pageKeys.map((pageKey) => SEO_PAGES[pageKey].canonicalPath),
    );
    expect(buildSeoPageMetadata(SEO_PAGES.peaTracking).title).toBe(
      'Suivi PEA : positions, valorisations et plus-values',
    );
    expect(buildSeoPageMetadata(SEO_PAGES.wealthTracking).title).toBe(
      'Suivi de patrimoine : application et tableau de bord',
    );
    expect(buildSeoPageMetadata(SEO_PAGES.ctoTracking).title).toBe(
      'Suivi CTO : positions, opérations et patrimoine global',
    );
  });

  it('renders parsable JSON-LD with breadcrumbs and visible FAQ only', async () => {
    render(await SeoLandingPage({ pageKey: 'portfolioCsvImport' }));

    const script = document.querySelector('script[type="application/ld+json"]');
    expect(script).not.toBeNull();

    const jsonLd = JSON.parse(script?.textContent ?? '{}') as {
      '@graph': Array<{ '@type': string }>;
    };

    expect(
      jsonLd['@graph'].some((node) => node['@type'] === 'BreadcrumbList'),
    ).toBe(true);
    expect(jsonLd['@graph'].some((node) => node['@type'] === 'FAQPage')).toBe(
      true,
    );
    expect(
      jsonLd['@graph'].some((node) => node['@type'] === 'SoftwareApplication'),
    ).toBe(false);
  });

  it('renders visible breadcrumbs and contextual primary CTAs', async () => {
    const pea = render(await SeoLandingPage({ pageKey: 'peaTracking' }));

    expect(
      screen.getByRole('navigation', { name: 'Fil d’Ariane' }),
    ).toBeVisible();
    expect(screen.getByRole('link', { name: 'Accueil' })).toHaveAttribute(
      'href',
      APP_ROUTES.home,
    );
    expect(screen.getByText('Comptes')).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Comptes' })).toBeNull();
    expect(
      screen.queryByRole('link', { name: 'Comptes et tableau de bord' }),
    ).toBeNull();
    expect(
      screen.getByRole('link', { name: 'Commencer le suivi de mon PEA' }),
    ).toHaveAttribute('href', APP_ROUTES.login);

    pea.unmount();

    const manual = render(
      await SeoLandingPage({ pageKey: 'manualWealthTracking' }),
    );

    expect(screen.getByText('Guides')).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Guides' })).toBeNull();

    manual.unmount();

    render(await SeoLandingPage({ pageKey: 'portfolioCsvImport' }));

    expect(
      screen.getByRole('link', { name: 'Voir le tableau de bord démo' }),
    ).toHaveAttribute('href', APP_ROUTES.demo);
  });

  it('uses explicit contextual links with descriptive anchors', () => {
    const serializedRelatedLists = new Set(
      pageKeys.map((pageKey) =>
        SEO_PAGES[pageKey].relatedLinks.map((link) => link.href).join('|'),
      ),
    );

    expect(serializedRelatedLists.size).toBeGreaterThan(4);

    for (const pageKey of pageKeys) {
      const config = SEO_PAGES[pageKey];

      expect(config.relatedLinks.length).toBeGreaterThanOrEqual(4);
      expect(config.relatedLinks.every((link) => link.href)).toBe(true);
      expect(
        config.relatedLinks.every((link) => knownSeoRoutes.has(link.href)),
      ).toBe(true);
      expect(
        config.relatedLinks.every((link) => link.href !== config.canonicalPath),
      ).toBe(true);
      expect(
        config.relatedLinks.every(
          (link) =>
            String(link.label) !== 'Lire la page' && link.label.length > 8,
        ),
      ).toBe(true);
    }

    expect(
      new Set(pageKeys.map((pageKey) => SEO_PAGES[pageKey].relatedIntro.title))
        .size,
    ).toBeGreaterThan(4);
    expect(
      new Set(pageKeys.map((pageKey) => SEO_PAGES[pageKey].faqIntro.title))
        .size,
    ).toBeGreaterThan(4);
  });

  it('keeps expected cluster routes linked from the relevant pages', () => {
    expect(getPageRouteCluster(SEO_PAGES.manualWealthTracking)).toEqual(
      expect.arrayContaining([...SEO_CLUSTER_ROUTES.manualPrivacy]),
    );
    expect(getPageRouteCluster(SEO_PAGES.wealthDashboard)).toEqual(
      expect.arrayContaining([...SEO_CLUSTER_ROUTES.calculations]),
    );
    expect(SEO_PAGES.peaTracking.relatedLinks.map((link) => link.href)).toEqual(
      expect.arrayContaining([
        APP_ROUTES.stockPortfolioTracking,
        APP_ROUTES.capitalGainsTracking,
        APP_ROUTES.calculationMethod,
        APP_ROUTES.wealthDashboard,
      ]),
    );
    expect(getPageRouteCluster(SEO_PAGES.stockPortfolioTracking)).toEqual(
      expect.arrayContaining([...SEO_CLUSTER_ROUTES.accounts]),
    );
  });

  it('distinguishes the official CTO cash account from the Patriviz cash model', async () => {
    render(await SeoLandingPage({ pageKey: 'ctoTracking' }));

    const officialDefinition = screen.getByRole('heading', {
      name: 'Un compte-titres à lire séparément puis globalement',
    }).parentElement;
    const patrivizCashModel = screen.getByRole('heading', {
      name: 'Ne pas confondre liquidités et compte séparé',
    }).parentElement;

    expect(
      screen.getByText(
        /Liquidités suivies comme position si vous les ajoutez/u,
      ),
    ).toBeVisible();
    expect(officialDefinition).not.toBeNull();
    expect(patrivizCashModel).not.toBeNull();
    expect(
      within(officialDefinition!).getByText(
        /compte espèces associé pour les achats, les ventes et les revenus/u,
      ),
    ).toBeVisible();
    expect(
      within(patrivizCashModel!).getByText(/position de type Liquidités/u),
    ).toBeVisible();
    expect(screen.queryByText(/CSV propre au CTO/u)).toBeNull();
    expect(screen.queryByText(/résultat réalisé propre au CTO/u)).toBeNull();
    expect(screen.getByText(/Ventes et résultat réalisé/u)).toBeVisible();
    expect(
      screen.getByText(/Quand les informations sont suffisantes/u),
    ).toBeVisible();
  });

  it('adds concrete examples to account-specific pages', async () => {
    const stockPortfolio = render(
      await SeoLandingPage({ pageKey: 'stockPortfolioTracking' }),
    );

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Suivre un portefeuille boursier composé d’actions et d’ETF',
      }),
    ).toBeVisible();
    expect(
      screen.getByText(/Actions, ETF, fonds et liquidités suivies/u),
    ).toBeVisible();
    expect(
      screen.getByText(
        /Plus-values, résultat réalisé et performance restent séparés/u,
      ),
    ).toBeVisible();
    expect(screen.queryByText(/compte espèces/u)).toBeNull();

    stockPortfolio.unmount();

    const pea = render(await SeoLandingPage({ pageKey: 'peaTracking' }));

    expect(
      screen.getByText(/un ETF Monde, une action européenne/u),
    ).toBeVisible();
    expect(
      screen.getAllByText(/Comment suivre un PEA dans Patriviz/u).length,
    ).toBeGreaterThanOrEqual(1);

    pea.unmount();

    const cto = render(await SeoLandingPage({ pageKey: 'ctoTracking' }));

    expect(
      screen.getByText(/plusieurs actions, un ETF et une position/u),
    ).toBeVisible();
    expect(
      screen.getByText(/Comment suivre un compte-titres étape par étape/u),
    ).toBeVisible();

    cto.unmount();

    render(await SeoLandingPage({ pageKey: 'assuranceVieTracking' }));

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Suivre plusieurs assurances-vie dans une vue globale',
      }),
    ).toBeVisible();
    expect(
      screen.getByText(/deux ou trois contrats avec des fonds euros/u),
    ).toBeVisible();
    expect(
      screen.getByText(/Comment suivre plusieurs contrats d’assurance-vie/u),
    ).toBeVisible();
  });

  it('covers application and software wording on the pillar page', async () => {
    render(await SeoLandingPage({ pageKey: 'wealthTracking' }));

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Application de suivi de patrimoine : une vue consolidée de vos comptes',
      }),
    ).toBeVisible();
    expect(
      screen.getByText(/logiciel d’agrégation automatique/u),
    ).toBeVisible();
    expect(screen.getAllByRole('article')).toHaveLength(3);
    expect(
      screen.getByRole('heading', {
        name: 'Ce que le suivi vous permet de comprendre',
      }),
    ).toBeVisible();
    expect(
      screen.getByRole('heading', {
        name: 'Comment tenir votre patrimoine à jour',
      }),
    ).toBeVisible();
    expect(
      screen.getByRole('heading', {
        name: 'Ce qu’il faut savoir avant d’interpréter les chiffres',
      }),
    ).toBeVisible();
  });

  it('describes the real CSV flow and technical limits', async () => {
    render(await SeoLandingPage({ pageKey: 'portfolioCsvImport' }));

    expect(
      screen.getByRole('heading', { name: 'Vue d’ensemble du flux CSV' }),
    ).toBeVisible();
    expect(
      screen.getByText(/choisir le modèle Patriviz adapté/u),
    ).toBeVisible();
    expect(
      screen.getAllByText(/appliquer les lignes prêtes/u).length,
    ).toBeGreaterThanOrEqual(1);
    expect(
      screen.getByText(/CSV limité à 2 000 lignes, 32 colonnes et 256 Ko/u),
    ).toBeVisible();
    expect(
      screen.getAllByText(/Les lignes prêtes peuvent être appliquées/u).length,
    ).toBeGreaterThanOrEqual(1);
  });

  it('explains capital gains numbers instead of leaving the preview alone', async () => {
    render(await SeoLandingPage({ pageKey: 'capitalGainsTracking' }));

    expect(
      screen.getByText(
        /68 000 € de valeur actuelle moins 55 600 € de coût d’achat reconstitué donnent 12 400 €/u,
      ),
    ).toBeVisible();
    expect(
      screen.getByText(/Le résultat réalisé de 1 850 € reste séparé/u),
    ).toBeVisible();
    expect(
      screen.getByText(
        /La performance de 5,8 % répond encore à une autre question/u,
      ),
    ).toBeVisible();
  });

  it('keeps public copy free of internal import and calculation jargon', async () => {
    const forbiddenTerms = [
      /ledger/u,
      /base de coût mesurable/u,
      /lignes calculables/u,
      /coût moyen retiré/u,
      /dénominateur/u,
      /clé métier/u,
      /hash de ligne/u,
      /mapping/u,
    ];

    for (const pageKey of pageKeys) {
      const { container, unmount } = render(await SeoLandingPage({ pageKey }));

      for (const term of forbiddenTerms) {
        expect(container.textContent).not.toMatch(term);
      }

      unmount();
    }
  });

  it('does not render internal editorial scaffolding as public copy', async () => {
    for (const pageKey of pageKeys) {
      const { unmount } = render(await SeoLandingPage({ pageKey }));

      expect(
        screen.queryByText(/Une page centrée sur un usage précis/u),
      ).toBeNull();
      expect(
        screen.queryByText(/Un exemple fictif, aligné avec l’interface/u),
      ).toBeNull();
      expect(screen.queryByText(/Ces aperçus ne chargent pas/u)).toBeNull();
      expect(
        screen.queryByText(/Points à clarifier avant d’utiliser Patriviz/u),
      ).toBeNull();
      expect(
        screen.queryByText(/Continuer avec les pages les plus proches/u),
      ).toBeNull();
      expect(
        screen.queryByText(/Les réponses qui évitent les contresens/u),
      ).toBeNull();
      expect(screen.queryByText(/Approfondir le même sujet/u)).toBeNull();

      unmount();
    }
  });

  it('adds substantive sections for Excel and manual tracking intents', async () => {
    const excel = render(
      await SeoLandingPage({ pageKey: 'excelAlternativeWealthTracking' }),
    );

    const comparison = within(
      screen.getByRole('table', {
        name: 'Comparer les usages : Excel et Patriviz',
      }),
    );
    expect(comparison.getByText('Excel / Sheets')).toBeVisible();
    expect(screen.getAllByText('Patriviz').length).toBeGreaterThanOrEqual(1);
    expect(
      screen.getByRole('rowheader', { name: 'Personnalisation' }),
    ).toBeVisible();
    expect(comparison.getByText('Très élevée')).toBeVisible();
    expect(comparison.getByText('Gratuit puis plans payants')).toBeVisible();
    expect(
      screen.getByText(/tableau Excel de suivi de patrimoine/u),
    ).toBeVisible();
    expect(screen.getByText(/fichier Excel de patrimoine/u)).toBeVisible();

    excel.unmount();

    render(await SeoLandingPage({ pageKey: 'manualWealthTracking' }));

    expect(
      screen.getByText(/Une méthode simple en quatre étapes/u),
    ).toBeVisible();
    expect(screen.getByText(/créer les comptes et enveloppes/u)).toBeVisible();
    expect(
      screen.getByText(
        /mettre à jour les valorisations à intervalle régulier/u,
      ),
    ).toBeVisible();
  });

  it('covers useful lexical variants on account pages without keyword stuffing', async () => {
    const pea = render(await SeoLandingPage({ pageKey: 'peaTracking' }));

    expect(screen.getByText(/tableau de suivi du PEA/u)).toBeVisible();
    expect(screen.getByText(/portefeuille PEA/u)).toBeVisible();
    expect(screen.getByText(/valorisation du PEA/u)).toBeVisible();

    pea.unmount();

    const cto = render(await SeoLandingPage({ pageKey: 'ctoTracking' }));

    expect(screen.getByText(/compte-titres ordinaire/u)).toBeVisible();
    expect(screen.getByText(/tableau de suivi CTO/u)).toBeVisible();
    expect(
      screen.getAllByText(/portefeuille boursier/u).length,
    ).toBeGreaterThan(0);

    cto.unmount();

    render(await SeoLandingPage({ pageKey: 'assuranceVieTracking' }));

    expect(
      screen.getByText(/tableau de suivi des assurances-vie/u),
    ).toBeVisible();
    expect(screen.getAllByText(/fonds euros/u).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/unités de compte/u).length).toBeGreaterThan(0);
  });

  it('keeps the shared SEO renderer as a server-only module', () => {
    const source = readFileSync(
      join(process.cwd(), 'app/_marketing/seo-pages.tsx'),
      'utf8',
    );

    expect(source).not.toMatch(/^['"]use client['"]/u);
    expect(source).not.toContain('useState');
    expect(source).not.toContain('useEffect');
  });
});

function getPageRouteCluster(
  config: (typeof SEO_PAGES)[keyof typeof SEO_PAGES],
) {
  return [
    config.canonicalPath,
    ...config.relatedLinks.map((link) => link.href),
  ];
}
