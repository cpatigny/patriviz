import { describe, expect, it } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';

import { PerformanceCalculatorClient } from './performance-calculator-client';

describe('PerformanceCalculatorClient', () => {
  it('keeps the global calculator simple until TWR valuations are requested', () => {
    render(<PerformanceCalculatorClient mode="global" />);

    expect(screen.getByText('Performance sur la période')).toBeVisible();
    expect(screen.getByText('Rendement personnel annualisé')).toBeVisible();
    expect(
      screen.getByRole('button', {
        name: 'Compléter les valorisations pour calculer le TWR',
      }),
    ).toBeVisible();
    expect(
      screen.queryByText('Valorisations nécessaires au TWR'),
    ).not.toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Compléter les valorisations pour calculer le TWR',
      }),
    );

    expect(screen.getByText('Valorisations nécessaires au TWR')).toBeVisible();
  });

  it('shows ambiguous TRI as a primary state without a principal rate', () => {
    const { container } = render(<PerformanceCalculatorClient mode="tri" />);
    const typeSelects = container.querySelectorAll('select');
    const amountInputs = screen.getAllByLabelText('Montant');
    const dateInputs = screen.getAllByLabelText('Date');

    fireEvent.change(typeSelects[1]!, { target: { value: 'income' } });
    fireEvent.change(amountInputs[1]!, { target: { value: '2500' } });
    fireEvent.change(dateInputs[1]!, { target: { value: '2026-06-01' } });
    fireEvent.change(typeSelects[2]!, { target: { value: 'investment' } });
    fireEvent.change(amountInputs[2]!, { target: { value: '1700' } });
    fireEvent.change(dateInputs[2]!, { target: { value: '2027-01-01' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter un flux' }));

    const nextAmountInputs = screen.getAllByLabelText('Montant');
    const nextDateInputs = screen.getAllByLabelText('Date');
    const nextTypeSelects = container.querySelectorAll('select');
    fireEvent.change(nextTypeSelects[3]!, { target: { value: 'final_value' } });
    fireEvent.change(nextAmountInputs[3]!, { target: { value: '500' } });
    fireEvent.change(nextDateInputs[3]!, { target: { value: '2027-06-01' } });

    expect(screen.getByText('Résultat potentiellement ambigu')).toBeVisible();
    expect(
      screen.getByText(
        /Un TRI unique ne peut pas être interprété de manière fiable/u,
      ),
    ).toBeVisible();
  });

  it('warns when XIRR annualizes a short period', () => {
    render(<PerformanceCalculatorClient mode="tri" />);
    const removeButtons = screen.getAllByRole('button', {
      name: 'Supprimer la ligne',
    });
    fireEvent.click(removeButtons[2]!);

    const typeSelects = document.querySelectorAll('select');
    const amountInputs = screen.getAllByLabelText('Montant');
    const dateInputs = screen.getAllByLabelText('Date');
    fireEvent.change(amountInputs[0]!, { target: { value: '1000' } });
    fireEvent.change(dateInputs[0]!, { target: { value: '2026-01-01' } });
    fireEvent.change(typeSelects[1]!, { target: { value: 'final_value' } });
    fireEvent.change(amountInputs[1]!, { target: { value: '1100' } });
    fireEvent.change(dateInputs[1]!, { target: { value: '2026-02-01' } });

    expect(
      screen.getByText(/Ce taux annualise une période courte/u),
    ).toBeVisible();
    expect(screen.getByText('Durée mesurée : 31 jours.')).toBeVisible();
  });

  it('shows export and sharing actions without asking for negative amounts', () => {
    render(<PerformanceCalculatorClient mode="tri" />);

    expect(screen.getAllByText('Argent investi').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Retrait').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Revenu').length).toBeGreaterThan(0);
    expect(
      screen.getAllByText('Valeur finale du portefeuille').length,
    ).toBeGreaterThan(0);
    expect(
      screen.getByRole('button', { name: /Exporter le résultat/u }),
    ).toBeVisible();
    expect(screen.getByRole('button', { name: /Partager/u })).toBeVisible();
    expect(
      screen.getByRole('button', { name: /Copier un lien prérempli/u }),
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: /Enregistrer sur cet appareil/u }),
    ).toBeVisible();
  });
});
