import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';

import { AddPortfolioAccountForm } from './add-portfolio-account-form';
import type { PortfolioAccountFormState } from './actions';

const noopAction = async (
  state: PortfolioAccountFormState,
): Promise<PortfolioAccountFormState> => state;

describe('AddPortfolioAccountForm', () => {
  it.each([
    [PORTFOLIO_ACCOUNT_KINDS.per, 'PER'],
    [PORTFOLIO_ACCOUNT_KINDS.pee, 'PEE'],
    [PORTFOLIO_ACCOUNT_KINDS.perco, 'PERCO / PERECO'],
    [PORTFOLIO_ACCOUNT_KINDS.livretA, 'Livret A'],
    [PORTFOLIO_ACCOUNT_KINDS.ldds, 'LDDS'],
    [PORTFOLIO_ACCOUNT_KINDS.lep, 'LEP'],
    [PORTFOLIO_ACCOUNT_KINDS.pel, 'PEL'],
    [PORTFOLIO_ACCOUNT_KINDS.cel, 'CEL'],
    [PORTFOLIO_ACCOUNT_KINDS.termDeposit, 'Compte à terme'],
    [PORTFOLIO_ACCOUNT_KINDS.bankSavingsOther, 'Autre épargne bancaire'],
  ])('renders %s as a selectable account type', (kind, label) => {
    render(
      <AddPortfolioAccountForm
        action={noopAction}
        initialValues={{
          institution: '',
          kind,
          name: '',
        }}
      />,
    );

    expect(
      screen.getByRole('combobox', { name: 'Type de compte' }),
    ).toHaveTextContent(label);
  });

  it('locks the account type field when the account already has linked data', () => {
    render(
      <AddPortfolioAccountForm
        action={noopAction}
        initialValues={{
          accountId: 'account-1',
          institution: 'Boursobank',
          kind: PORTFOLIO_ACCOUNT_KINDS.pea,
          kindLocked: true,
          name: 'PEA principal',
        }}
      />,
    );

    expect(
      screen.getByRole('combobox', { name: 'Type de compte' }),
    ).toBeDisabled();
    expect(
      screen.getByText(
        'Type verrouillé après ajout de positions, opérations ou valorisations.',
      ),
    ).toBeVisible();
  });

  it('renders and pre-fills the optional account opening date', () => {
    const { container } = render(
      <AddPortfolioAccountForm
        action={noopAction}
        initialValues={{
          institution: 'Boursobank',
          kind: PORTFOLIO_ACCOUNT_KINDS.pea,
          name: 'PEA principal',
          openedAt: '2021-04-12',
        }}
      />,
    );

    expect(screen.getByLabelText("Date d'ouverture")).toHaveTextContent(
      '12/04/2021',
    );
    expect(container.querySelector('input[name="openedAt"]')).toHaveValue(
      '2021-04-12',
    );
  });
});
