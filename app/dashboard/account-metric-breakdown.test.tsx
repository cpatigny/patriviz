import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { AccountMetricBreakdown } from './account-metric-breakdown';

describe('AccountMetricBreakdown', () => {
  it('renders account-level metric rows', () => {
    render(
      <AccountMetricBreakdown
        currency="EUR"
        rows={[
          {
            accountId: 'account-1',
            accountName: 'PEA Boursorama',
            secondaryLabel: 'PEA',
            value: '1250.00',
          },
          {
            accountId: 'account-2',
            accountName: 'Livret A',
            secondaryLabel: 'Livret A',
            value: '-300.00',
          },
        ]}
        title="Détail par compte"
      />,
    );

    expect(screen.getByText('Détail par compte')).toBeInTheDocument();
    expect(screen.getByText('PEA Boursorama')).toBeInTheDocument();
    expect(screen.getByText('PEA')).toBeInTheDocument();
    expect(screen.getByText('1 250,00 €')).toBeInTheDocument();
    expect(screen.getAllByText('Livret A')).toHaveLength(2);
    expect(screen.getByText('-300,00 €')).toBeInTheDocument();
  });

  it('renders nothing without contributing accounts', () => {
    const { container } = render(
      <AccountMetricBreakdown currency="EUR" rows={[]} title="Détail" />,
    );

    expect(container).toBeEmptyDOMElement();
  });
});
