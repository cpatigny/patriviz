import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { EstimatedGainLossCard } from './estimated-gain-loss-card';

describe('EstimatedGainLossCard', () => {
  it('renders a positive estimated result with its contribution rate', () => {
    render(
      <EstimatedGainLossCard
        currency="EUR"
        estimatedGainLoss={{
          amount: '2500.00',
          rate: 0.25,
        }}
      />,
    );

    expect(screen.getByText('Résultat estimé')).toBeInTheDocument();
    expect(screen.getByText('2 500,00 €')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Écart entre la valeur actuelle et les apports nets. +25 % des apports nets.',
      ),
    ).toBeInTheDocument();
  });

  it('renders an unavailable state without a current value', () => {
    render(<EstimatedGainLossCard currency="EUR" estimatedGainLoss={null} />);

    expect(screen.getByLabelText('Valeur à renseigner')).toBeInTheDocument();
    expect(
      screen.getByText(/comparer votre patrimoine aux apports nets/i),
    ).toBeInTheDocument();
  });
});
