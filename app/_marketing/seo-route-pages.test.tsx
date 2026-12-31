import { beforeEach, describe, expect, it } from '@jest/globals';
import { render, screen, within } from '@testing-library/react';

import AlternativeExcelPage, {
  metadata as alternativeExcelMetadata,
} from '@/app/alternative-excel-suivi-patrimoine/page';
import AssuranceVieTrackingPage, {
  metadata as assuranceVieMetadata,
} from '@/app/suivi-assurance-vie/page';
import CtoTrackingPage, { metadata as ctoMetadata } from '@/app/suivi-cto/page';
import ImportCsvPage, {
  metadata as importCsvMetadata,
} from '@/app/import-csv-portefeuille/page';
import ManualTrackingPage, {
  metadata as manualMetadata,
} from '@/app/suivi-patrimoine-manuel/page';
import NoBankConnectionPage, {
  metadata as noBankConnectionMetadata,
} from '@/app/suivi-patrimoine-sans-connexion-bancaire/page';
import PeaTrackingPage, { metadata as peaMetadata } from '@/app/suivi-pea/page';
import StockPortfolioTrackingPage, {
  metadata as stockPortfolioMetadata,
} from '@/app/suivi-portefeuille-bourse/page';
import WealthDashboardPage, {
  metadata as dashboardMetadata,
} from '@/app/tableau-de-bord-patrimoine/page';
import WealthTrackingPage, {
  metadata as wealthMetadata,
} from '@/app/suivi-patrimoine/page';
import CapitalGainsPage, {
  metadata as capitalGainsMetadata,
} from '@/app/suivi-plus-values/page';
import ToolsPage, { metadata as toolsMetadata } from '@/app/outils/page';
import PortfolioPerformanceCalculatorPage, {
  metadata as portfolioPerformanceCalculatorMetadata,
} from '@/app/calculateur-performance-portefeuille/page';
import ModifiedDietzCalculatorPage, {
  metadata as modifiedDietzCalculatorMetadata,
} from '@/app/calculateur-modified-dietz/page';
import XirrPortfolioCalculatorPage, {
  metadata as xirrPortfolioCalculatorMetadata,
} from '@/app/calculateur-tri-portefeuille/page';
import TwrCalculatorPage, {
  metadata as twrCalculatorMetadata,
} from '@/app/calculateur-twr/page';
import AboutPage, { metadata as aboutMetadata } from '@/app/a-propos/page';
import DemoPage, { metadata as demoMetadata } from '@/app/demo/page';
import CalculationMethodPage, {
  metadata as calculationMethodMetadata,
} from '@/app/methode-calculs/page';
import { APP_ROUTES } from '@/lib/constants/routes';
import { PUBLIC_PAGE_INTENTS } from '@/lib/seo/public-page-intents';
import sitemap from '@/app/sitemap';
import { mockResizeObserver } from '@/tests/support/dom';

jest.mock('@/lib/auth/app-shell-runtime', () => ({
  getAuthenticatedAppUser: async () => ({ id: 'test-user' }),
}));
jest.mock('@/components/app/public-header-server', () => ({
  PublicHeaderServer: () => <div data-testid="public-header" />,
}));

jest.mock('@/components/auth/sign-in-button', () => ({
  SignInButton: () => <button>Continuer avec Google</button>,
}));

jest.mock('@/lib/analytics/client', () => ({
  ...jest.requireActual('@/lib/analytics/client'),
  captureAnalyticsEvent: jest.fn(),
}));

const routePages = [
  {
    component: DemoPage,
    h1: 'Vue d’ensemble',
    metadata: demoMetadata,
    path: APP_ROUTES.demo,
  },
  {
    component: AboutPage,
    h1: 'Patriviz aide à suivre son patrimoine sans connecter ses comptes.',
    metadata: aboutMetadata,
    path: APP_ROUTES.about,
  },
  {
    component: CalculationMethodPage,
    h1: 'Comment Patriviz calcule ses indicateurs',
    metadata: calculationMethodMetadata,
    path: APP_ROUTES.calculationMethod,
  },
  {
    component: WealthTrackingPage,
    h1: 'Application de suivi de patrimoine : une vue consolidée de vos comptes',
    metadata: wealthMetadata,
    path: '/suivi-patrimoine',
  },
  {
    component: ManualTrackingPage,
    h1: 'Suivre son patrimoine manuellement, sans automatisation bancaire',
    metadata: manualMetadata,
    path: '/suivi-patrimoine-manuel',
  },
  {
    component: NoBankConnectionPage,
    h1: 'Suivre son patrimoine sans connecter ses comptes',
    metadata: noBankConnectionMetadata,
    path: '/suivi-patrimoine-sans-connexion-bancaire',
  },
  {
    component: AlternativeExcelPage,
    h1: 'Une alternative à Excel pour structurer votre suivi patrimonial',
    metadata: alternativeExcelMetadata,
    path: '/alternative-excel-suivi-patrimoine',
  },
  {
    component: WealthDashboardPage,
    h1: 'Un tableau de bord pour lire votre patrimoine',
    metadata: dashboardMetadata,
    path: '/tableau-de-bord-patrimoine',
  },
  {
    component: StockPortfolioTrackingPage,
    h1: 'Suivre un portefeuille boursier composé d’actions et d’ETF',
    metadata: stockPortfolioMetadata,
    path: '/suivi-portefeuille-bourse',
  },
  {
    component: PeaTrackingPage,
    h1: 'Votre PEA, au-delà du solde.',
    metadata: peaMetadata,
    path: '/suivi-pea',
  },
  {
    component: AssuranceVieTrackingPage,
    h1: 'Suivre plusieurs assurances-vie dans une vue globale',
    metadata: assuranceVieMetadata,
    path: '/suivi-assurance-vie',
  },
  {
    component: CtoTrackingPage,
    h1: 'Suivre un CTO dans son patrimoine global',
    metadata: ctoMetadata,
    path: '/suivi-cto',
  },
  {
    component: ImportCsvPage,
    h1: 'Importer un CSV de portefeuille dans Patriviz',
    metadata: importCsvMetadata,
    path: '/import-csv-portefeuille',
  },
  {
    component: CapitalGainsPage,
    h1: 'Comprendre vos plus-values sans confondre les indicateurs',
    metadata: capitalGainsMetadata,
    path: '/suivi-plus-values',
  },
  {
    component: ToolsPage,
    h1: 'Calculateurs de performance de portefeuille',
    metadata: toolsMetadata,
    path: '/outils',
  },
  {
    component: PortfolioPerformanceCalculatorPage,
    h1: 'Calculateur de performance de portefeuille avec apports et retraits',
    metadata: portfolioPerformanceCalculatorMetadata,
    path: '/calculateur-performance-portefeuille',
  },
  {
    component: ModifiedDietzCalculatorPage,
    h1: 'Calculateur Modified Dietz pour mesurer la performance d’un portefeuille',
    metadata: modifiedDietzCalculatorMetadata,
    path: '/calculateur-modified-dietz',
  },
  {
    component: XirrPortfolioCalculatorPage,
    h1: 'Calculateur de TRI pour un portefeuille avec des flux datés',
    metadata: xirrPortfolioCalculatorMetadata,
    path: '/calculateur-tri-portefeuille',
  },
  {
    component: TwrCalculatorPage,
    h1: 'Calculateur TWR : mesurer une performance sans l’effet des versements',
    metadata: twrCalculatorMetadata,
    path: '/calculateur-twr',
  },
] as const;

const reviewedRouteSources = [
  {
    claim:
      /produit d’épargne réglementé.+portefeuille de titres et de placements éligibles/u,
    component: PeaTrackingPage,
    heading: 'Un suivi centré sur les positions détenues',
    href: 'https://www.service-public.fr/particuliers/vosdroits/F2385',
    label: 'Service-Public — Plan d’épargne en actions (PEA)',
  },
  {
    claim:
      /En l’absence de retrait, les gains réinvestis dans le PEA ne sont pas imposés.+avant ou après cinq ans/u,
    component: PeaTrackingPage,
    heading: 'Ne pas confondre plus-value, résultat et performance',
    href: 'https://www.service-public.fr/particuliers/vosdroits/F22449',
    label: 'Service-Public — Plus-values de valeurs mobilières',
  },
  {
    claim:
      /sert à détenir des titres.+compte espèces associé pour les achats, les ventes et les revenus/u,
    component: CtoTrackingPage,
    heading: 'Un compte-titres à lire séparément puis globalement',
    href: 'https://www.amf-france.org/fr/espace-epargnants/comprendre-les-produits-financiers/supports-dinvestissement/compte-titres',
    label: 'AMF — Compte-titres',
  },
  {
    claim:
      /plus ou moins-value.+différence entre le prix de cession net et le prix d’acquisition ou de souscription.+les deux bases étant déterminées selon les règles officielles applicables/u,
    component: CtoTrackingPage,
    heading: 'Ventes et résultat réalisé',
    href: 'https://www.impots.gouv.fr/particulier/les-cessions-mobilieres',
    label: 'impots.gouv.fr — Les cessions mobilières',
  },
  {
    claim:
      /investie dans un fonds en euros ou des supports en unités de compte/u,
    component: AssuranceVieTrackingPage,
    heading: 'Valoriser les supports du contrat',
    href: 'https://www.service-public.fr/particuliers/vosdroits/F35395',
    label: 'Service-Public — Assurance-vie',
  },
  {
    claim:
      /lors d’un rachat partiel ou total, seuls les gains sont imposables.+date des versements et de la durée du contrat/u,
    component: AssuranceVieTrackingPage,
    heading: 'Distinguer valeur, rachat et fiscalité estimée',
    href: 'https://www.economie.gouv.fr/particuliers/gerer-mon-argent/gerer-mon-budget-et-mon-epargne/quelle-est-la-fiscalite-de-lassurance-vie',
    label: 'economie.gouv.fr — Fiscalité de l’assurance-vie',
  },
  {
    claim:
      /plus ou moins-value.+différence entre le prix de cession net et le prix d’acquisition ou de souscription.+les deux bases étant déterminées selon les règles officielles applicables/u,
    component: CapitalGainsPage,
    heading: 'Ce qui a déjà été vendu',
    href: 'https://www.impots.gouv.fr/particulier/les-cessions-mobilieres',
    label: 'impots.gouv.fr — Les cessions mobilières',
  },
  {
    claim:
      /Les GIPS Standards décrivent un cadre de présentation de la performance/u,
    component: CapitalGainsPage,
    heading: 'Une mesure de rendement, pas un gain fiscal',
    href: 'https://www.gipsstandards.org/standards/gips-standards-for-firms/gips-standards-handbook-for-firms/',
    label: 'GIPS Standards — Handbook for Firms',
  },
] as const;

const reviewedRouteComponents = [
  PeaTrackingPage,
  CtoTrackingPage,
  AssuranceVieTrackingPage,
  CapitalGainsPage,
] as const;

describe('SEO route pages', () => {
  beforeEach(() => {
    mockResizeObserver();
  });

  it('routes each search intent explicitly and reserves position examples for the account family', async () => {
    const expectedFamilies = [
      [WealthTrackingPage, 'overview'],
      [WealthDashboardPage, 'overview'],
      [ManualTrackingPage, 'workflow'],
      [NoBankConnectionPage, 'workflow'],
      [AlternativeExcelPage, 'comparison'],
      [ImportCsvPage, 'documentation'],
      [CapitalGainsPage, 'documentation'],
      [PeaTrackingPage, 'account'],
      [CtoTrackingPage, 'account'],
      [AssuranceVieTrackingPage, 'account'],
      [StockPortfolioTrackingPage, 'account'],
    ] as const;

    for (const [component, family] of expectedFamilies) {
      const { unmount } = render(await component());
      expect(screen.getByRole('main')).toHaveAttribute(
        'data-seo-family',
        family,
      );
      const example = screen.queryByRole('table', {
        name: /Exemple fictif de positions|Répartition des supports/u,
      });
      if (family === 'account') {
        expect(example).toBeVisible();
      } else {
        expect(example).toBeNull();
      }
      unmount();
    }
  });
  it('renders each public SEO route with its expected H1 and canonical metadata', async () => {
    for (const route of routePages) {
      const { container, unmount } = render(await route.component());

      expect(container.querySelectorAll('h1')).toHaveLength(1);
      expect(
        screen.getByRole('heading', { level: 1, name: route.h1 }),
      ).toBeVisible();
      expect(route.metadata.alternates?.canonical).toBe(route.path);

      unmount();
    }
  });

  it('keeps archived guide routes distinct while the private sitemap stays empty', async () => {
    const sitemapPaths = sitemap()
      .map(({ url }) => new URL(url).pathname)
      .sort();
    const routePaths = routePages.map((route) => route.path).sort();
    const titles = routePages.map((route) => route.metadata.title);
    const descriptions = routePages.map((route) => route.metadata.description);
    const h1s: string[] = [];

    expect(sitemapPaths).toEqual([]);
    expect(routePaths).toHaveLength(
      Object.keys(PUBLIC_PAGE_INTENTS).length - 1,
    );
    expect(new Set(titles).size).toBe(titles.length);
    expect(new Set(descriptions).size).toBe(descriptions.length);

    for (const route of routePages) {
      const intent = PUBLIC_PAGE_INTENTS[route.path];
      const { container, unmount } = render(await route.component());
      const heading = screen.getByRole('heading', {
        level: 1,
        name: route.h1,
      });

      expect(route.metadata).toMatchObject({
        description: intent.description,
        title: intent.title,
      });
      expect(route.metadata.alternates?.canonical).toBe(route.path);
      expect(container.querySelectorAll('h1')).toHaveLength(1);
      h1s.push(heading.textContent ?? '');
      unmount();
    }

    expect(new Set(h1s).size).toBe(h1s.length);
  });

  it('keeps reviewed sources inside their named route sections', async () => {
    for (const route of reviewedRouteSources) {
      const { unmount } = render(await route.component());
      const heading = screen.getByRole('heading', { name: route.heading });
      const owningContainer = heading.parentElement;

      expect(owningContainer).not.toBeNull();
      expect(
        within(owningContainer!).getByRole('link', { name: route.label }),
      ).toHaveAttribute('href', route.href);
      expect(within(owningContainer!).getByText(route.claim)).toBeVisible();

      unmount();
    }
  });

  it('keeps reviewed source URLs out of route JSON-LD', async () => {
    for (const route of reviewedRouteSources) {
      const { container, unmount } = render(await route.component());
      const jsonLd = Array.from(
        container.querySelectorAll('script[type="application/ld+json"]'),
      )
        .map((script) => script.textContent)
        .join('');

      expect(jsonLd).not.toContain(route.href);

      unmount();
    }
  });

  it('shows the publisher and review date for every reviewed route', async () => {
    for (const component of reviewedRouteComponents) {
      const { unmount } = render(await component());
      const attribution = screen.getByRole('complementary', {
        name: 'Informations éditoriales',
      });

      expect(
        within(attribution).getByText('Publié et maintenu par Patriviz'),
      ).toBeVisible();
      expect(attribution.querySelector('time')).toHaveAttribute(
        'dateTime',
        '2026-09-02',
      );

      unmount();
    }
  });

  it('presents PEA indicators as Patriviz estimates from entered data', async () => {
    render(await PeaTrackingPage());

    const indicatorHeading = screen.getByRole('heading', {
      name: 'Ne pas confondre plus-value, résultat et performance',
    });
    const indicatorSection = indicatorHeading.parentElement;

    expect(indicatorSection).not.toBeNull();
    expect(
      within(indicatorSection!).getByText(
        /Patriviz peut estimer la plus-value latente, le résultat réalisé et la performance annuelle à partir des opérations, valorisations et mouvements que vous renseignez/u,
      ),
    ).toBeVisible();
    expect(
      within(indicatorSection!).getByText(
        /Ces estimations ne remplacent pas les documents du courtier, votre déclaration fiscale ni un conseil professionnel personnalisé/u,
      ),
    ).toBeVisible();
  });

  it('keeps long calculator breadcrumb titles desktop-only', async () => {
    const { container } = render(await XirrPortfolioCalculatorPage());

    expect(
      screen.getByRole('navigation', { name: 'Fil d’Ariane' }),
    ).toBeVisible();
    expect(screen.getByRole('link', { name: 'Accueil' })).toHaveAttribute(
      'href',
      APP_ROUTES.home,
    );
    expect(screen.getByRole('link', { name: 'Outils' })).toHaveAttribute(
      'href',
      APP_ROUTES.tools,
    );

    const currentPage = container.querySelector('[aria-current="page"]');

    expect(currentPage).toHaveTextContent(
      'Calculateur de TRI pour un portefeuille avec des flux datés',
    );
    expect(currentPage?.closest('li')).toHaveClass('hidden', 'lg:inline-flex');
  });
});
