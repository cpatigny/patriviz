import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { AccountDetailTabs } from './account-detail-tabs';

describe('AccountDetailTabs', () => {
  it('renders the default positions tab immediately without an intermediate skeleton', () => {
    const { container } = render(
      <AccountDetailTabs
        accountKind="PEA"
        positions={<section>Positions panel</section>}
        transactions={<section>Transactions panel</section>}
        valuations={<section>Valuations panel</section>}
      />,
    );

    expect(screen.getByRole('tab', { name: 'Positions' })).toBeVisible();
    expect(screen.getByText('Positions panel')).toBeInTheDocument();
    expect(container.querySelector('[data-slot="skeleton"]')).toBeNull();
  });
});
