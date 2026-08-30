import { describe, expect, it } from '@jest/globals';
import { render, screen, within } from '@testing-library/react';

import AccountsLoading from './loading';

describe('AccountsLoading', () => {
  it('mirrors the accounts financial register instead of the legacy card grid', () => {
    render(<AccountsLoading />);

    expect(screen.getByTestId('accounts-kpi-skeleton')).toBeVisible();
    expect(screen.getAllByTestId('account-register-row-skeleton')).toHaveLength(
      5,
    );
    expect(screen.getByTestId('accounts-search-skeleton')).toBeVisible();
    expect(document.querySelectorAll('[data-slot="card"]')).toHaveLength(0);
  });

  it('places every register metric in the same mobile and desktop grid cells as live rows', () => {
    render(<AccountsLoading />);

    const row = screen.getAllByTestId('account-register-row-skeleton').at(0);
    if (!row) {
      throw new Error('Expected the first account register skeleton row');
    }
    const rowContent = within(row);

    expect(row).toHaveClass(
      'overflow-hidden',
      'rounded-2xl',
      'border',
      'bg-card',
      'sm:rounded-none',
      'sm:border-0',
      'sm:border-b',
      'grid-cols-[minmax(0,1fr)_2.75rem]',
      'sm:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)_2.75rem]',
      'min-[75rem]:grid-cols-[minmax(0,1.55fr)_minmax(0,0.75fr)_minmax(0,0.8fr)_minmax(0,0.65fr)_2rem]',
    );
    expect(rowContent.getByTestId('account-identity-skeleton')).toHaveClass(
      'col-start-1',
      'row-start-1',
      'min-[75rem]:col-start-1',
      'min-[75rem]:row-start-1',
    );
    expect(rowContent.getByTestId('account-latest-value-skeleton')).toHaveClass(
      'col-span-2',
      'col-start-1',
      'row-start-2',
      'border-t',
      'sm:col-span-1',
      'sm:col-start-2',
      'sm:row-start-1',
      'sm:border-t-0',
      'min-[75rem]:col-start-2',
      'min-[75rem]:row-start-1',
    );
    expect(rowContent.getByTestId('account-gain-skeleton')).toHaveClass(
      'col-span-2',
      'col-start-1',
      'row-start-3',
      'border-t',
      'sm:col-span-1',
      'sm:col-start-2',
      'sm:row-start-2',
      'sm:border-t-0',
      'min-[75rem]:col-start-3',
      'min-[75rem]:row-start-1',
    );
    expect(rowContent.getByTestId('account-valuation-skeleton')).toHaveClass(
      'col-span-2',
      'col-start-1',
      'row-start-4',
      'border-t',
      'sm:col-span-1',
      'sm:row-start-2',
      'sm:border-t-0',
      'min-[75rem]:col-start-4',
      'min-[75rem]:row-start-1',
    );
    expect(rowContent.getByTestId('account-row-action-skeleton')).toHaveClass(
      'col-start-2',
      'row-start-1',
      'sm:col-start-3',
      'min-[75rem]:col-start-5',
    );
    expect(rowContent.getByTestId('account-mobile-cta-skeleton')).toHaveClass(
      'flex',
      'sm:hidden',
    );
  });

  it('uses the live KPI strip elevation in light and dark themes', () => {
    render(<AccountsLoading />);

    expect(screen.getByTestId('accounts-kpi-skeleton')).toHaveClass(
      'shadow-[0_0.75rem_2.5rem_rgb(15_23_42/0.07)]',
      'dark:shadow-none',
    );
  });

  it('stacks KPIs on phones and matches tablet and desktop borders', () => {
    render(<AccountsLoading />);

    expect(screen.getByTestId('accounts-kpi-skeleton')).toHaveClass(
      'grid-cols-1',
      'sm:grid-cols-2',
      'xl:grid-cols-4',
      '[&>*:nth-child(n+2)]:border-t',
      'sm:[&>*:nth-child(2)]:border-t-0',
      'sm:[&>*:nth-child(2n)]:border-l',
      'xl:[&>*:nth-child(n+2)]:border-t-0',
      'xl:[&>*:nth-child(n+2)]:border-l',
    );
    expect(screen.getByTestId('accounts-kpi-skeleton')).not.toHaveClass(
      'grid-cols-2',
    );
  });
});
