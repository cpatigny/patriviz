import { beforeAll, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react';

import { AnnualPerformanceSection } from './annual-performance-section';

describe('AnnualPerformanceSection', () => {
  beforeAll(() => {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: jest.fn((query: string) => ({
        addEventListener: jest.fn(),
        addListener: jest.fn(),
        dispatchEvent: jest.fn(),
        matches: false,
        media: query,
        onchange: null,
        removeEventListener: jest.fn(),
        removeListener: jest.fn(),
      })),
    });
  });

  it('renders annual performance rows with signed money and percent values', async () => {
    render(
      <AnnualPerformanceSection
        currency="EUR"
        scope="account"
        rows={[
          {
            endValue: '12760.00',
            endValuedAt: '2025-12-31T00:00:00.000Z',
            gainLossAmount: '1760.00',
            label: '2025',
            method: 'MODIFIED_DIETZ',
            netCashContributionsAmount: '1000.00',
            performanceNeutralizedFlowsAmount: '1000.00',
            performanceRate: 0.1675,
            startValue: '10000.00',
            startValuedAt: '2025-01-01T00:00:00.000Z',
            status: 'complete',
            usesCarriedEndValue: false,
            usesCarriedStartValue: false,
            year: 2025,
          },
        ]}
      />,
    );

    expect(screen.getByText('Performance annuelle')).toBeInTheDocument();
    expect(screen.getByText('Année')).toBeInTheDocument();
    expect(screen.getAllByText('Valeur au début').length).toBeGreaterThan(0);
    expect(screen.getAllByLabelText(/Valeur au début/).length).toBeGreaterThan(
      0,
    );
    expect(screen.getAllByText('Performance estimée').length).toBeGreaterThan(
      0,
    );
    expect(screen.getAllByText('Gain/perte').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Apports nets').length).toBeGreaterThan(0);
    expect(screen.getAllByText('2025').length).toBeGreaterThan(0);
    expect(screen.getByText('Méthode : Modified Dietz estimé.')).toBeVisible();
    expect(screen.getAllByText('10 000,00 €').length).toBeGreaterThan(0);
    expect(screen.getAllByText('+16,8 %').length).toBeGreaterThan(0);
    expect(screen.getAllByText('+1 760,00 €').length).toBeGreaterThan(0);
    expect(screen.getAllByText('+1 000,00 €').length).toBeGreaterThan(0);
    const scrollAreas = Array.from(
      document.querySelectorAll('[data-slot="scroll-area"]'),
    );
    const yearHeader = screen.getByRole('columnheader', { name: 'Année' });

    expect(
      scrollAreas.some((scrollArea) =>
        scrollArea.classList.contains('max-h-[17.5rem]'),
      ),
    ).toBe(true);
    expect(
      scrollAreas.some((scrollArea) =>
        scrollArea.classList.contains('max-h-[28rem]'),
      ),
    ).toBe(false);
    expect(
      scrollAreas.every((scrollArea) => !scrollArea.contains(yearHeader)),
    ).toBe(true);
    expect(yearHeader).not.toHaveClass('sticky');
    await flushScrollAreaMeasurement();
  });

  it('renders the current-year label and insufficient-data help trigger', async () => {
    render(
      <AnnualPerformanceSection
        currency="EUR"
        scope="portfolio"
        rows={[
          {
            endValue: '10800.00',
            endValuedAt: '2026-05-01T00:00:00.000Z',
            gainLossAmount: '800.00',
            label: '2026 en cours',
            method: 'MODIFIED_DIETZ',
            netCashContributionsAmount: '10000.00',
            performanceNeutralizedFlowsAmount: '10000.00',
            performanceRate: 0.1583,
            startValue: '0.00',
            startValuedAt: '2026-01-01T00:00:00.000Z',
            status: 'complete',
            usesCarriedEndValue: true,
            usesCarriedStartValue: false,
            year: 2026,
          },
          {
            endValue: '10800.00',
            endValuedAt: '2025-12-31T00:00:00.000Z',
            gainLossAmount: '-200.00',
            label: '2025',
            method: 'NOT_COMPUTABLE',
            netCashContributionsAmount: '1000.00',
            performanceNeutralizedFlowsAmount: '1000.00',
            performanceRate: null,
            startValue: '10000.00',
            startValuedAt: '2025-01-01T00:00:00.000Z',
            status: 'insufficient_performance_data',
            usesCarriedEndValue: false,
            usesCarriedStartValue: false,
            year: 2025,
          },
        ]}
      />,
    );

    expect(screen.getAllByText('2026 en cours').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Valeur portée').length).toBeGreaterThan(0);
    expect(
      screen.getAllByLabelText(/Aide : Valeur portée/).length,
    ).toBeGreaterThan(0);
    expect(screen.getAllByText('+800,00 €').length).toBeGreaterThan(0);
    expect(screen.getAllByText('-200,00 €').length).toBeGreaterThan(0);
    expect(
      screen.getByText(
        'Les virements entre vos comptes peuvent être comptés comme des flux externes, ce qui peut rendre cette estimation moins précise.',
      ),
    ).toBeInTheDocument();
    expect(screen.getAllByText('Non calculable').length).toBeGreaterThan(0);
    expect(
      screen.getAllByText('Historique insuffisant').length,
    ).toBeGreaterThan(0);
    expect(
      screen.getByRole('button', { name: 'Comprendre le calcul' }),
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: 'Comprendre le calcul' }),
    );
    expect(
      await screen.findByRole('heading', {
        name: 'Comprendre les indicateurs de performance',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByText(/Performance ajustée des flux/i).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByText(/Rendement personnel annualisé/i).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByText(/Performance hors effet des flux/i).length,
    ).toBeGreaterThan(0);
    await flushScrollAreaMeasurement();
  });

  it('does not display neutralized technical flows as net cash contributions', async () => {
    render(
      <AnnualPerformanceSection
        currency="EUR"
        scope="portfolio"
        rows={[
          {
            endValue: '15000.00',
            endValuedAt: '2025-12-31T00:00:00.000Z',
            gainLossAmount: '1000.00',
            label: '2025',
            method: 'MODIFIED_DIETZ',
            netCashContributionsAmount: '0.00',
            performanceNeutralizedFlowsAmount: '4000.00',
            performanceRate: 0.0768,
            startValue: '10000.00',
            startValuedAt: '2025-01-01T00:00:00.000Z',
            status: 'complete',
            usesCarriedEndValue: false,
            usesCarriedStartValue: false,
            year: 2025,
          },
        ]}
      />,
    );

    expect(screen.getAllByText('0,00 €').length).toBeGreaterThan(0);
    expect(screen.getAllByText('10 000,00 €').length).toBeGreaterThan(0);
    expect(screen.queryByText('+4 000,00 €')).not.toBeInTheDocument();
    await flushScrollAreaMeasurement();
  });

  it('can render only the card layout for constrained surfaces', async () => {
    render(
      <AnnualPerformanceSection
        currency="EUR"
        displayMode="cards"
        scope="position"
        rows={[
          {
            endValue: '12760.00',
            endValuedAt: '2025-12-31T00:00:00.000Z',
            gainLossAmount: '1760.00',
            label: '2025',
            method: 'MODIFIED_DIETZ',
            netCashContributionsAmount: '1000.00',
            performanceNeutralizedFlowsAmount: '1000.00',
            performanceRate: 0.1675,
            startValue: '10000.00',
            startValuedAt: '2025-01-01T00:00:00.000Z',
            status: 'complete',
            usesCarriedEndValue: false,
            usesCarriedStartValue: false,
            year: 2025,
          },
        ]}
      />,
    );

    expect(screen.getByText('2025')).toBeInTheDocument();
    expect(screen.getByText('Valeur au début')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(document.querySelector('[data-slot="scroll-area"]')).not.toHaveClass(
      'max-h-[28rem]',
    );
    await flushScrollAreaMeasurement();
  });

  it('renders an empty net cash contribution when an old row misses the field', async () => {
    render(
      <AnnualPerformanceSection
        currency="EUR"
        scope="portfolio"
        rows={[
          {
            endValue: '15000.00',
            endValuedAt: '2025-12-31T00:00:00.000Z',
            gainLossAmount: '1000.00',
            label: '2025',
            method: 'MODIFIED_DIETZ',
            performanceNeutralizedFlowsAmount: '4000.00',
            performanceRate: 0.0768,
            startValue: null,
            startValuedAt: '2025-01-01T00:00:00.000Z',
            status: 'complete',
            usesCarriedEndValue: false,
            usesCarriedStartValue: false,
            year: 2025,
          },
        ]}
      />,
    );

    expect(screen.getAllByText('—').length).toBeGreaterThan(0);
    expect(screen.queryByText('+4 000,00 €')).not.toBeInTheDocument();
    await flushScrollAreaMeasurement();
  });
});

async function flushScrollAreaMeasurement() {
  await act(async () => {
    await new Promise((resolve) => {
      window.setTimeout(resolve, 0);
    });
  });
}
