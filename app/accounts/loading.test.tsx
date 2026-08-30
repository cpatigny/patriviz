import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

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
});
