import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { AccountDetailTabs } from './account-detail-tabs';
import { ACCOUNT_DETAIL_TAB_VALUES } from './account-detail-tab-values';

describe('AccountDetailTabs', () => {
  it('renders the default positions tab immediately without an intermediate skeleton', () => {
    const { container } = render(
      <AccountDetailTabs
        accountKind="PEA"
        initialTab={ACCOUNT_DETAIL_TAB_VALUES.positions}
        positions={<section>Positions panel</section>}
        transactions={<section>Transactions panel</section>}
        valuations={<section>Valuations panel</section>}
      />,
    );

    expect(screen.getByRole('tab', { name: 'Positions' })).toBeVisible();
    expect(screen.getByText('Positions panel')).toBeInTheDocument();
    expect(container.querySelector('[data-slot="skeleton"]')).toBeNull();
  });

  it('renders the URL-selected operations tab immediately on first paint', () => {
    render(
      <AccountDetailTabs
        accountKind="PEA"
        initialTab={ACCOUNT_DETAIL_TAB_VALUES.transactions}
        positions={<section>Positions panel</section>}
        transactions={<section>Transactions panel</section>}
        valuations={<section>Valuations panel</section>}
      />,
    );

    expect(screen.getByRole('tab', { name: 'Opérations' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });
});
