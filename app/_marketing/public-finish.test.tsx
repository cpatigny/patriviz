import { render, screen, within } from '@testing-library/react';
import { PublicHeader } from '@/components/app/public-header';
import { SEO_PAGES } from './seo-page-content';
import { SeoDocumentationLayout } from './seo-documentation-layout';
import { SeoComparisonLayout } from './seo-comparison-layout';
import { SeoFaqSection, SeoRelatedLinks } from './seo-shared-sections';
import { LandingProofSections } from './landing-proof-sections';

jest.mock('next/navigation', () => ({ usePathname: () => '/' }));
jest.mock('./landing-preview-data', () => {
  const { LANDING_PREVIEW } = jest.requireActual('./landing-preview-data');
  return {
    LANDING_PREVIEW: {
      ...LANDING_PREVIEW,
      allocation: [...LANDING_PREVIEW.allocation].reverse(),
    },
  };
});

it('keeps the named PEA total and cash coherent when allocation order changes', () => {
  render(<LandingProofSections />);
  const table = screen.getByRole('table', { name: /PEA fictif/ });
  expect(
    within(table).getByRole('row', { name: /Valeur du compte/ }),
  ).toHaveTextContent('79 600');
  expect(
    within(table).getByRole('row', { name: /Liquidités/ }),
  ).toHaveTextContent('5 000');
});

it('preserves shared headings, answers and links without redundant heading labels', () => {
  const config = SEO_PAGES.peaTracking;
  render(
    <>
      <SeoFaqSection config={config} />
      <SeoRelatedLinks config={config} />
    </>,
  );
  expect(
    screen.getByRole('heading', { level: 2, name: config.faqIntro.title }),
  ).toBeVisible();
  expect(
    screen.getByRole('heading', { level: 2, name: config.relatedIntro.title }),
  ).toBeVisible();
  expect(screen.getByText(config.faq[0]!.answer)).toBeVisible();
  expect(screen.getAllByRole('link')).toHaveLength(config.relatedLinks.length);
  expect(screen.queryByText('Questions fréquentes')).not.toBeInTheDocument();
  expect(screen.queryByText('À lire ensuite')).not.toBeInTheDocument();
});

it('exposes the CSV procedure as six ordered steps but keeps format choices unordered', () => {
  render(<SeoDocumentationLayout config={SEO_PAGES.portfolioCsvImport} />);
  const procedure = screen
    .getByRole('heading', { name: 'Vue d’ensemble du flux CSV' })
    .closest('section')!;
  const steps = within(procedure).getByRole('list');
  expect(steps.tagName).toBe('OL');
  expect(
    within(steps)
      .getAllByRole('listitem')
      .map((item) => item.textContent),
  ).toEqual([
    'choisir le modèle Patriviz adapté',
    'préparer les données dans le format attendu',
    'déposer le fichier ou coller le contenu',
    'prévisualiser les lignes avant toute écriture',
    'corriger les erreurs ou supports à associer',
    'appliquer les lignes prêtes',
  ]);
  const formats = screen
    .getByRole('heading', {
      name: 'Des modèles Patriviz, pas un import courtier universel',
    })
    .closest('section')!;
  expect(within(formats).getByRole('list').tagName).toBe('UL');
});

it('offers a deliberate French break for the long comparison label and retains row semantics', () => {
  render(
    <SeoComparisonLayout config={SEO_PAGES.excelAlternativeWealthTracking} />,
  );
  const label = screen.getByRole('rowheader', { name: /Personnali/ });
  expect(label.textContent).toBe('Personnali\u00adsation');
  expect(
    within(label.closest('tr')!)
      .getAllByRole('cell')
      .map((cell) => cell.textContent),
  ).toEqual(['Très élevée', 'Structure prédéfinie']);
});

it('keeps public desktop navigation order consistent without changing contextual guide destinations', () => {
  const { rerender } = render(<PublicHeader showLandingLinks />);
  const labels = ['Fonctionnalités', 'Démo', 'Guides', 'Tarifs'];
  const navOrder = () =>
    screen
      .getAllByRole('link')
      .map((link) => link.textContent)
      .filter((label) => labels.includes(label!));
  expect(navOrder()).toEqual(labels);
  expect(screen.getByRole('link', { name: 'Guides' })).toHaveAttribute(
    'href',
    '/#usages',
  );
  rerender(<PublicHeader />);
  expect(navOrder()).toEqual(labels);
  expect(screen.getByRole('link', { name: 'Guides' })).toHaveAttribute(
    'href',
    '/suivi-patrimoine',
  );
});
