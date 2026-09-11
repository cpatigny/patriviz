import { describe, expect, it } from '@jest/globals';
import { render, screen, within } from '@testing-library/react';

import { APP_ROUTES } from '@/lib/constants/routes';

import ToolsPage, { metadata } from './page';

jest.mock('@/components/app/public-header-server', () => ({
  PublicHeaderServer: () => <div data-testid="public-header" />,
}));

describe('ToolsPage', () => {
  it('keeps metadata and renders one H1', async () => {
    const { container } = render(await ToolsPage());

    expect(container.querySelectorAll('h1')).toHaveLength(1);
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Calculateurs de performance de portefeuille',
      }),
    ).toBeVisible();
    expect(
      screen.getByRole('navigation', { name: 'Fil d’Ariane' }),
    ).toBeVisible();
    expect(screen.getByRole('link', { name: 'Accueil' })).toHaveAttribute(
      'href',
      APP_ROUTES.home,
    );
    const currentPage = screen.getByText('Outils');

    expect(currentPage).toHaveAttribute('aria-current', 'page');
    expect(currentPage.closest('a')).toBeNull();
    expect(metadata.alternates?.canonical).toBe(APP_ROUTES.tools);
  });

  it('prioritizes the global calculator before specialized calculators', async () => {
    const { container } = render(await ToolsPage());
    const text = container.textContent ?? '';
    const globalIndex = text.indexOf(
      'Calculateur de performance de portefeuille',
    );
    const modifiedDietzIndex = text.indexOf('Calculateur Modified Dietz');
    const xirrIndex = text.indexOf('Calculateur TRI portefeuille');
    const twrIndex = text.indexOf('Calculateur TWR');

    expect(globalIndex).toBeGreaterThan(-1);
    expect(modifiedDietzIndex).toBeGreaterThan(globalIndex);
    expect(xirrIndex).toBeGreaterThan(globalIndex);
    expect(twrIndex).toBeGreaterThan(globalIndex);
  });

  it('uses contextual CTAs and crawlable links for all calculators', async () => {
    render(await ToolsPage());

    expect(
      screen.getByRole('link', { name: /Commencer le calcul/u }),
    ).toHaveAttribute('href', APP_ROUTES.performancePortfolioCalculator);
    expect(
      screen.getAllByRole('link', { name: /Calculer avec Modified Dietz/u })[0],
    ).toHaveAttribute('href', APP_ROUTES.modifiedDietzCalculator);
    expect(
      screen.getAllByRole('link', { name: /Calculer mon TRI/u })[0],
    ).toHaveAttribute('href', APP_ROUTES.xirrPortfolioCalculator);
    expect(
      screen.getAllByRole('link', { name: /Calculer un TWR/u })[0],
    ).toHaveAttribute('href', APP_ROUTES.twrCalculator);
  });

  it('renders orientation and comparison content', async () => {
    render(await ToolsPage());

    expect(
      screen.getByRole('heading', {
        level: 2,
        name: 'Quelle question voulez-vous éclairer ?',
      }),
    ).toBeVisible();
    const choices = screen.getByRole('list', {
      name: 'Choisir selon mes données',
    });
    const rows = within(choices).getAllByRole('listitem');
    expect(rows).toHaveLength(3);
    for (const [index, href] of [
      APP_ROUTES.modifiedDietzCalculator,
      APP_ROUTES.xirrPortfolioCalculator,
      APP_ROUTES.twrCalculator,
    ].entries()) {
      expect(within(rows[index]!).getByRole('link')).toHaveAttribute(
        'href',
        href,
      );
      expect(within(rows[index]!).getByText(/Limite/u)).toBeVisible();
      expect(
        within(rows[index]!).getByText('Données nécessaires'),
      ).toBeVisible();
    }
    expect(
      within(rows[0]!).getByRole('heading', {
        name: /Mesurer la performance du portefeuille sur une période/u,
      }),
    ).toBeVisible();
    expect(
      within(rows[1]!).getByRole('heading', {
        name: /Mesurer le rendement personnel annualisé/u,
      }),
    ).toBeVisible();
    expect(
      within(rows[2]!).getByRole('heading', {
        name: /Isoler la performance du portefeuille des apports et retraits/u,
      }),
    ).toBeVisible();
    expect(
      screen.getByText(/Ces méthodes répondent à des questions différentes/u),
    ).toBeVisible();
  });
});
