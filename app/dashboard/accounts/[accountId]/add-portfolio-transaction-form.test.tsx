import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from '@jest/globals';

import {
  AddPortfolioTransactionForm,
  type PortfolioTransactionFormValues,
} from './add-portfolio-transaction-form';
import { type PortfolioTransactionFormState } from './portfolio-transaction-form-state';

const initialValues: PortfolioTransactionFormValues = {
  accountId: 'account-1',
  amount: '',
  description: '',
  executedAt: '2026-04-29',
  kind: 'CASH_DEPOSIT',
};

const noopAction = async (
  state: PortfolioTransactionFormState,
): Promise<PortfolioTransactionFormState> => state;

describe('AddPortfolioTransactionForm', () => {
  it('shows the initial operation date in the date picker trigger', () => {
    render(
      <AddPortfolioTransactionForm
        action={noopAction}
        initialValues={initialValues}
      />,
    );

    const dateTrigger = screen.getByRole('button', {
      name: 'Date de l’opération (requis)',
    });

    expect(dateTrigger).toHaveTextContent('29/04/2026');

    const hiddenExecutedAtInput = document.querySelector(
      'input[name="executedAt"]',
    ) as HTMLInputElement | null;

    expect(hiddenExecutedAtInput?.value).toBe('2026-04-29');
  });

  it('opens the calendar popover when the trigger is clicked', () => {
    render(
      <AddPortfolioTransactionForm
        action={noopAction}
        initialValues={initialValues}
      />,
    );

    const dateTrigger = screen.getByRole('button', {
      name: 'Date de l’opération (requis)',
    });

    fireEvent.click(dateTrigger);

    expect(dateTrigger).toHaveAttribute('aria-expanded', 'true');
  });
});
