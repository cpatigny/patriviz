import { render, screen } from '@testing-library/react';

import {
  AccountSummaryMetric,
  AccountSummaryStrip,
} from './account-summary-strip';

describe('AccountSummaryStrip', () => {
  it('keeps a single-balance account to its one supplied metric', () => {
    render(
      <AccountSummaryStrip>
        <AccountSummaryMetric label="Solde" value="1 200,00 €" />
      </AccountSummaryStrip>,
    );

    expect(screen.getAllByTestId('account-summary-metric')).toHaveLength(1);
    expect(screen.getByTestId('account-summary-strip')).toHaveClass(
      'grid-cols-1',
      'sm:grid-cols-2',
      'xl:grid-flow-col',
    );
  });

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

  it('uses two balanced tablet columns for two metrics and horizontal dividers on desktop', () => {
    render(
      <AccountSummaryStrip>
        <AccountSummaryMetric label="Valeur" value="1 200,00 €" />
        <AccountSummaryMetric label="Plus-value" value="+200,00 €" />
      </AccountSummaryStrip>,
    );

    const [firstMetric, secondMetric] = screen.getAllByTestId(
      'account-summary-metric',
    );

    expect(screen.getByTestId('account-summary-strip')).toHaveClass(
      'grid-cols-1',
      'sm:grid-cols-2',
      'xl:grid-flow-col',
    );
    expect(screen.getByTestId('account-summary-strip')).not.toHaveClass(
      'divide-y',
    );
    expect(firstMetric).toHaveClass(
      'sm:border-b-0',
      'sm:odd:pr-5',
      'xl:first:border-l-0',
    );
    expect(secondMetric).toHaveClass(
      'sm:even:border-l',
      'sm:even:pl-5',
      'xl:border-l',
    );
  });

  it('spans an odd final tablet metric without adding an empty implied cell', () => {
    render(
      <AccountSummaryStrip>
        <AccountSummaryMetric label="Valeur" value="1 200,00 €" />
        <AccountSummaryMetric label="Plus-value" value="+200,00 €" />
        <AccountSummaryMetric label="Liquidités" value="200,00 €" />
      </AccountSummaryStrip>,
    );

    const metrics = screen.getAllByTestId('account-summary-metric');

    expect(metrics).toHaveLength(3);
    expect(metrics[2]).toHaveClass(
      'sm:last:odd:col-span-2',
      'sm:[&:nth-child(3)]:border-t',
      'sm:[&:nth-child(3)]:px-0',
      'xl:col-auto',
      'xl:border-t-0',
      'xl:[&:nth-child(3)]:px-5',
    );
  });
});
