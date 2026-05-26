import { describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import {
  ACCOUNT_DETAIL_TAB_VALUES,
  type AccountDetailTabValue,
} from './account-detail-tab-values';

jest.mock('../_hooks/use-account-detail-tab', () => ({
  useAccountDetailTab: (initialTab: AccountDetailTabValue) => ({
    activeTab: initialTab,
    pending: false,
    selectTab: jest.fn(),
  }),
}));

describe('AccountDetailTabs', () => {
  it('renders the default positions tab immediately without an intermediate skeleton', async () => {
    const { AccountDetailTabs } = await import('./account-detail-tabs');
    const { container } = render(
      <AccountDetailTabs
        activePanel={<section>Positions panel</section>}
        accountKind="PEA"
        initialTab={ACCOUNT_DETAIL_TAB_VALUES.positions}
      />,
    );

    expect(screen.getByRole('tab', { name: 'Positions' })).toBeVisible();
    expect(screen.getByText('Positions panel')).toBeInTheDocument();
    expect(container.querySelector('[data-slot="skeleton"]')).toBeNull();
  });

  it('renders the URL-selected operations tab immediately on first paint', async () => {
    const { AccountDetailTabs } = await import('./account-detail-tabs');

    render(
      <AccountDetailTabs
        activePanel={<section>Transactions panel</section>}
        accountKind="PEA"
        initialTab={ACCOUNT_DETAIL_TAB_VALUES.transactions}
      />,
    );

    expect(screen.getByRole('tab', { name: 'Opérations' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });
});
