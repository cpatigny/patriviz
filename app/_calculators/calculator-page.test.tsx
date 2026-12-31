import { describe, expect, it } from '@jest/globals';
import { render, screen, within } from '@testing-library/react';

import {
  PerformanceCalculatorPage,
  CALCULATOR_PAGES,
  buildCalculatorPageMetadata,
} from './performance-calculator-page';

jest.mock('@/lib/auth/app-shell-runtime', () => ({
  getAuthenticatedAppUser: async () => ({ id: 'test-user' }),
}));
jest.mock('@/components/app/public-header-server', () => ({
  PublicHeaderServer: () => null,
}));

const GIPS_URL =
  'https://www.gipsstandards.org/standards/gips-standards-for-firms/gips-standards-handbook-for-firms/';
const MICROSOFT_XIRR_URL =
  'https://support.microsoft.com/en-us/excel/functions/xirr-function';

const cases = [
  [
    'global',
    '/calculateur-performance-portefeuille',
    'Quelle méthode utiliser ?',
    [GIPS_URL, MICROSOFT_XIRR_URL],
  ],
  [
    'modifiedDietz',
    '/calculateur-modified-dietz',
    'Comprendre Modified Dietz',
    [GIPS_URL],
  ],
  [
    'tri',
    '/calculateur-tri-portefeuille',
    'Comprendre le TRI/XIRR',
    [MICROSOFT_XIRR_URL],
  ],
  ['twr', '/calculateur-twr', 'Comprendre le TWR', [GIPS_URL]],
] as const;

const methodDetails = {
  global: [
    /Valeur initiale, valeur finale, flux datés/u,
    /Demande des valorisations autour des flux/u,
  ],
  modifiedDietz: [
    /Chaque mouvement est pondéré selon le temps/u,
    /pas une annualisation automatique/u,
  ],
  tri: [
    /rendement annualisé de l’argent investi/u,
    /plusieurs TRI peuvent exister/u,
  ],
  twr: [/deux valorisations réellement connues/u, /Sans ces valorisations/u],
};

describe.each(cases)(
  'Public calculator %s',
  (pageKey, canonical, explanation, expectedSources) => {
    it('renders an ungated calculator before its own method guide and optional signup', async () => {
      const { container } = render(
        await PerformanceCalculatorPage({ pageKey }),
      );
      expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
      const inputs = screen.getByRole('region', { name: 'Vos données' });
      expect(inputs).toBeVisible();
      expect(
        screen.getByRole('region', { name: 'Vos résultats' }),
      ).toBeVisible();
      expect(
        within(inputs).getByRole('button', { name: 'Utiliser un exemple' }),
      ).toBeEnabled();
      const guide = screen.getByRole('region', { name: explanation });
      for (const detail of methodDetails[pageKey]) {
        expect(within(guide).getByText(detail)).toBeVisible();
      }
      expect(
        screen.getByRole('complementary', {
          name: 'Informations éditoriales',
        }),
      ).toHaveTextContent('Publié et maintenu par Patriviz');
      expect(screen.getByText('2 septembre 2026')).toHaveAttribute(
        'dateTime',
        '2026-09-02',
      );
      expect(
        screen.getByText(
          'Les résultats sont des calculs fournis à titre informatif, fondés sur les données que vous saisissez ; ils ne constituent pas un conseil financier individualisé.',
        ),
      ).toBeVisible();
      const methodLinks = within(guide).getAllByRole('link');
      expect(methodLinks).toHaveLength(expectedSources.length);
      for (const href of expectedSources) {
        expect(
          methodLinks.some((link) => link.getAttribute('href') === href),
        ).toBe(true);
      }
      expect(
        inputs.compareDocumentPosition(guide) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      const signup = screen.getByRole('link', {
        name: 'Commencer mon suivi dans Patriviz',
      });
      expect(signup).toHaveAttribute('href', '/login');
      expect(
        inputs.compareDocumentPosition(signup) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      expect(
        guide.compareDocumentPosition(signup) &
          (pageKey === 'global'
            ? Node.DOCUMENT_POSITION_PRECEDING
            : Node.DOCUMENT_POSITION_FOLLOWING),
      ).toBeTruthy();
      expect(container.querySelector('#calculateur')).not.toContainElement(
        signup,
      );
      expect(
        screen.getByText(/Vos montants restent dans votre navigateur/u),
      ).toBeVisible();
      if (pageKey === 'global') {
        expect(screen.getByText('Scénarios et partage')).toBeVisible();
        expect(screen.getByText(/Exemple fictif\./u)).toHaveTextContent(
          'au 15 janvier 2026',
        );
        expect(screen.getByText(/Exemple fictif\./u)).toHaveTextContent(
          'au 15 décembre 2026',
        );
      } else {
        const navigation = screen.getByRole('navigation', {
          name: 'Repères du calculateur',
        });
        for (const link of within(navigation).getAllByRole('link')) {
          expect(
            container.querySelector(link.getAttribute('href')!),
          ).not.toBeNull();
        }
        expect(
          within(guide).getByRole('heading', { name: 'Logique du calcul' }),
        ).toBeVisible();
        expect(
          within(guide).getByRole('heading', { name: 'Limites de lecture' }),
        ).toBeVisible();
        const exampleButton = within(inputs).getByRole('button', {
          name: 'Utiliser un exemple',
        });
        const firstField = within(inputs).getAllByRole('textbox')[0]!;
        expect(
          exampleButton.compareDocumentPosition(firstField) &
            Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
        expect(
          screen.getByRole('button', { name: 'Ouvrir mes scénarios' }),
        ).toBeVisible();
      }
      expect(screen.getByText(/Exemple fictif\./u)).toBeVisible();
    });

    it('preserves canonical metadata and exact visible/structured FAQ parity', async () => {
      const { container } = render(
        await PerformanceCalculatorPage({ pageKey }),
      );
      const metadata = buildCalculatorPageMetadata(CALCULATOR_PAGES[pageKey]);
      expect(metadata.alternates?.canonical).toBe(canonical);
      expect(metadata.openGraph?.url).toBe(canonical);
      const data = JSON.parse(
        container.querySelector('script[type="application/ld+json"]')!
          .textContent!,
      );
      const faq = data['@graph'].find(
        (item: { '@type': string }) => item['@type'] === 'FAQPage',
      );
      const visibleFaq = screen.getByRole('region', {
        name: 'Comprendre le résultat',
      });
      expect(
        within(visibleFaq).getAllByRole('heading', { level: 3 }),
      ).toHaveLength(faq.mainEntity.length);
      for (const question of faq.mainEntity) {
        expect(
          within(visibleFaq).getByRole('heading', { name: question.name }),
        ).toBeVisible();
        expect(
          within(visibleFaq).getByText(question.acceptedAnswer.text),
        ).toBeVisible();
      }
      expect(data['@graph'][0].itemListElement[2].item).toBe(
        `https://patriviz.com${canonical}`,
      );
      for (const href of expectedSources) {
        expect(JSON.stringify(data)).not.toContain(href);
      }
    });
  },
);
