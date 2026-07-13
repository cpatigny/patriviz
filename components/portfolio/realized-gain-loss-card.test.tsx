import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { RealizedGainLossCard } from './realized-gain-loss-card';

describe('RealizedGainLossCard', () => {
  it('renders a negative realized gain as an explicit net realized loss', () => {
    render(
      <RealizedGainLossCard
        currency="EUR"
        summary={{
          amount: '-300.00',
          directFeesTotal: '5.00',
          excludedCount: 0,
          removedCostBasisTotal: '1000.00',
          salesProceedsTotal: '700.00',
          status: 'complete',
          transactionCount: 1,
        }}
        title="Plus-values réalisées"
      />,
    );

    expect(screen.getByText('Plus-values réalisées')).toBeVisible();
    expect(screen.getByText('-300,00 €')).toBeVisible();
    expect(screen.getByText(/moins-value réalisée nette/i)).toBeVisible();
    expect(screen.getByText('Produits de cession')).toBeVisible();
    expect(screen.getByText('Prix de revient sorti')).toBeVisible();
    expect(screen.getByText('Frais directs')).toBeVisible();
  });

  it('renders non-computable realized gains without fake zero amounts', () => {
    render(
      <RealizedGainLossCard
        currency="EUR"
        summary={{
          amount: null,
          directFeesTotal: null,
          excludedCount: 2,
          removedCostBasisTotal: null,
          salesProceedsTotal: null,
          status: 'not_computable',
          transactionCount: 0,
        }}
        title="Plus-values réalisées"
      />,
    );

    expect(
      screen.getByText('Plus-values réalisées non calculables'),
    ).toBeVisible();
    expect(screen.getByText(/2 ventes exclues/i)).toBeVisible();
    expect(screen.queryByText('0,00 €')).not.toBeInTheDocument();
  });

  it('renders nothing without realized activity', () => {
    const { container } = render(
      <RealizedGainLossCard
        currency="EUR"
        summary={null}
        title="Plus-values réalisées"
      />,
    );

    expect(container).toBeEmptyDOMElement();
  });
});
