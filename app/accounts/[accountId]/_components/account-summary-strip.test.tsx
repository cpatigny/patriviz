import { render, screen } from '@testing-library/react';

import {
  AccountSummaryMetric,
  AccountSummaryStrip,
} from './account-summary-strip';

describe('AccountSummaryStrip', () => {
  it('keeps the supplied financial metrics together without manufacturing placeholders', () => {
    render(
      <AccountSummaryStrip>
        <AccountSummaryMetric label="Valeur" value="1 200,00 €" />
        <AccountSummaryMetric label="Plus-value" value="+200,00 €" />
      </AccountSummaryStrip>,
    );

    expect(screen.getAllByTestId('account-summary-metric')).toHaveLength(2);
    expect(screen.getByText('Valeur')).toBeVisible();
    expect(screen.getByText('1 200,00 €')).toBeVisible();
    expect(
      screen.queryByTestId('account-summary-placeholder'),
    ).not.toBeInTheDocument();
  });

  it('keeps status content attached to its qualifying metric', () => {
    render(
      <AccountSummaryStrip>
        <AccountSummaryMetric
          label="Liquidités"
          status={<p>Liquidités négatives</p>}
          value="-20,00 €"
        />
      </AccountSummaryStrip>,
    );

    const metric = screen.getByTestId('account-summary-metric');

    expect(metric).toHaveTextContent('Liquidités');
    expect(metric).toHaveTextContent('Liquidités négatives');
  });
});
