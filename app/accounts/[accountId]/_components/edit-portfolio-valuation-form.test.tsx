import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { EditPortfolioValuationForm } from './edit-portfolio-valuation-form';
import type { PortfolioValuationFormState } from './portfolio-valuation-form-state';

const noopAction = async (
  state: PortfolioValuationFormState,
): Promise<PortfolioValuationFormState> => state;

describe('EditPortfolioValuationForm', () => {
  it('explains bond valuation semantics when editing one snapshot', () => {
    render(
      <EditPortfolioValuationForm
        action={noopAction}
        initialValues={{
          accountId: 'account-1',
          accountKind: 'PEA',
          positionAssetType: 'BOND',
          snapshotId: 'snapshot-1',
          value: '2500.00',
          valuedAt: '2026-05-15',
        }}
      />,
    );

    expect(
      screen.getByRole('spinbutton', {
        name: /Valeur de marché de la ligne/i,
      }),
    ).toHaveAttribute('placeholder', '2500');
    expect(
      screen.getByText(/Valeur de marché hors coupon couru/i),
    ).toBeVisible();
    expect(screen.getByText(/pas le nominal/i)).toBeVisible();
  });
});
