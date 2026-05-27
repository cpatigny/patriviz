import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { getDuplicateElementIds } from '@/tests/support/dom';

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

  it('keeps field ids unique when several valuation edit forms are mounted', () => {
    const { container } = render(
      <>
        <EditPortfolioValuationForm
          action={noopAction}
          initialValues={{
            accountId: 'account-1',
            accountKind: 'PEA',
            positionAssetType: 'ETF',
            snapshotId: 'snapshot-1',
            value: '2500.00',
            valuedAt: '2026-05-15',
          }}
        />
        <EditPortfolioValuationForm
          action={noopAction}
          initialValues={{
            accountId: 'account-1',
            accountKind: 'PEA',
            positionAssetType: 'ETF',
            snapshotId: 'snapshot-2',
            value: '2700.00',
            valuedAt: '2026-05-16',
          }}
        />
      </>,
    );

    expect(getDuplicateElementIds(container)).toEqual([]);
  });

  it('shows an inline error when the edited valuation date is before account opening', () => {
    render(
      <EditPortfolioValuationForm
        action={noopAction}
        initialValues={{
          accountId: 'account-1',
          accountKind: 'PEA',
          accountOpenedAt: '2026-06-01',
          positionAssetType: 'ETF',
          snapshotId: 'snapshot-1',
          value: '2500.00',
          valuedAt: '2026-05-15',
        }}
      />,
    );

    expect(
      screen.getByText(
        'La date ne peut pas être antérieure à l’ouverture du compte.',
      ),
    ).toBeVisible();
    expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeDisabled();
  });
});
