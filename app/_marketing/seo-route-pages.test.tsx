import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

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
import { APP_ROUTES } from '@/lib/constants/routes';

jest.mock('@/components/app/public-header-server', () => ({
  PublicHeaderServer: () => <div data-testid="public-header" />,
}));

const routePages = [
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
    h1: 'Suivre son PEA dans son patrimoine global',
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

describe('SEO route pages', () => {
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
        name: /Exemple fictif de positions/u,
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
