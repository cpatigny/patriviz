import { describe, expect, it } from '@jest/globals';
import { render, screen, within } from '@testing-library/react';

import CalculationMethodPage, { metadata } from './page';

jest.mock('@/components/app/public-header-server', () => ({
  PublicHeaderServer: () => <div data-testid="public-header" />,
}));

const IMPOTS_URL =
  'https://www.impots.gouv.fr/particulier/les-cessions-mobilieres';
const GIPS_URL =
  'https://www.gipsstandards.org/standards/gips-standards-for-firms/gips-standards-handbook-for-firms/';

describe('CalculationMethodPage', () => {
  it('offers a reading article with navigable formulas before signup actions', async () => {
    const { container } = render(await CalculationMethodPage());
    const article = screen.getByRole('article', {
      name: 'Comment Patriviz calcule ses indicateurs',
    });
    const navigation = screen.getByRole('navigation', {
      name: 'Sommaire méthode',
    });
    for (const link of navigation.querySelectorAll('a')) {
      expect(article.querySelector(link.getAttribute('href')!)).not.toBeNull();
    }
    const signup = screen.getByRole('link', {
      name: 'Créer mon suivi gratuitement',
    });
    expect(
      container
        .querySelector('#performance-annuelle')!
        .compareDocumentPosition(signup) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });
  it('documents calculation methods with one H1 and visible indicator sections', async () => {
    const { container } = render(await CalculationMethodPage());

    expect(metadata.title).toBe(
      'Méthode de calcul Patriviz : valeur, performance et plus-values',
    );
    expect(container.querySelectorAll('h1')).toHaveLength(1);
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Comment Patriviz calcule ses indicateurs',
      }),
    ).toBeVisible();
    expect(
      screen.getByRole('navigation', { name: 'Fil d’Ariane' }),
    ).toBeVisible();
    expect(
      screen
        .getByRole('navigation', { name: 'Sommaire méthode' })
        .querySelector('a[href="#performance-annuelle"]'),
    ).not.toBeNull();
    expect(
      screen.getByRole('link', { name: 'Créer mon suivi gratuitement' }),
    ).toHaveAttribute('href', '/login');
    expect(
      screen.getByRole('heading', { level: 2, name: 'Patrimoine brut' }),
    ).toBeVisible();
    expect(
      screen.getByRole('heading', {
        level: 2,
        name: 'Patrimoine après fiscalité estimée',
      }),
    ).toBeVisible();
    expect(
      screen.getByRole('heading', { level: 2, name: 'Plus-value latente' }),
    ).toBeVisible();
    expect(
      screen.getByRole('heading', { level: 2, name: 'Résultat réalisé' }),
    ).toBeVisible();
    expect(
      screen.getByRole('heading', {
        level: 2,
        name: 'Performance annuelle avec la méthode Modified Dietz',
      }),
    ).toBeVisible();
    expect(
      screen.getAllByText(/Modified Dietz/u).length,
    ).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/Méthode Modified Dietz/u)).toBeVisible();
    expect(
      screen.getByText(/neutralise les apports et retraits/u),
    ).toBeVisible();
    expect(
      screen.getByText(/ne remplacent pas une déclaration/u),
    ).toBeVisible();
    expect(container.textContent).not.toMatch(/ledger/u);
    expect(container.textContent).not.toMatch(/base de coût mesurable/u);
    expect(container.textContent).not.toMatch(/coût moyen retiré/u);
    expect(container.textContent).not.toMatch(/dénominateur/u);
  });

  it('identifies Patriviz as publisher and shows the explicit review date', async () => {
    render(await CalculationMethodPage());

    expect(
      screen.getByRole('complementary', {
        name: 'Informations éditoriales',
      }),
    ).toHaveTextContent('Publié et maintenu par Patriviz');
    expect(screen.getByText('2 septembre 2026')).toHaveAttribute(
      'dateTime',
      '2026-09-02',
    );
  });

  it.each([
    { heading: 'Résultat réalisé', href: IMPOTS_URL },
    {
      heading: 'Performance annuelle avec la méthode Modified Dietz',
      href: GIPS_URL,
    },
  ])(
    'keeps the source for $heading inside its claim section',
    async ({ heading, href }) => {
      render(await CalculationMethodPage());

      const title = screen.getByRole('heading', { level: 2, name: heading });
      const section = title.closest('section');

      expect(section).not.toBeNull();
      expect(within(section!).getByRole('link')).toHaveAttribute('href', href);
    },
  );

  it('contrasts the official disposal gain basis with the Patriviz reconstruction', async () => {
    render(await CalculationMethodPage());

    const title = screen.getByRole('heading', {
      level: 2,
      name: 'Résultat réalisé',
    });
    const section = title.closest('section');

    expect(section).not.toBeNull();
    expect(
      within(section!).getByText(
        /L’administration fiscale définit officiellement la plus ou moins-value de cession comme la différence entre le prix de cession net et le prix d’acquisition ou de souscription/u,
      ),
    ).toBeVisible();
    expect(
      within(section!).getByText(
        /Patriviz reconstruit pour son suivi patrimonial un coût moyen pondéré.+ce calcul n’est pas celui de la déclaration fiscale/u,
      ),
    ).toBeVisible();
    expect(
      within(section!).getByRole('link', {
        name: 'impots.gouv.fr — Les cessions mobilières',
      }),
    ).toHaveAttribute('href', IMPOTS_URL);
  });

  it('renders parsable breadcrumbs and FAQ JSON-LD without software duplication', async () => {
    render(await CalculationMethodPage());

    const script = document.querySelector('script[type="application/ld+json"]');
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
    expect(script?.textContent).not.toContain(IMPOTS_URL);
    expect(script?.textContent).not.toContain(GIPS_URL);
  });
});
