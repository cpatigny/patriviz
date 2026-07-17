import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { BILLING_QUOTA_ERROR_MESSAGES } from '@/lib/billing/billing-quota-messages';
import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';

import { AddPortfolioAccountForm } from './add-portfolio-account-form';
import type { PortfolioAccountFormState } from './actions';

const noopAction = async (
  state: PortfolioAccountFormState,
): Promise<PortfolioAccountFormState> => state;

describe('AddPortfolioAccountForm', () => {
  it('focuses the account name field when the form mounts', async () => {
    render(<AddPortfolioAccountForm action={noopAction} />);

    await waitFor(() => {
      expect(
        screen.getByRole('textbox', { name: /Nom du compte/i }),
      ).toHaveFocus();
    });
  });

  it.each([
    [PORTFOLIO_ACCOUNT_KINDS.peaPme, 'PEA-PME'],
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

  it.each([
    [PORTFOLIO_ACCOUNT_KINDS.pea, 'PEA'],
    [PORTFOLIO_ACCOUNT_KINDS.lifeInsurance, 'Assurance-vie'],
    [PORTFOLIO_ACCOUNT_KINDS.brokerage, 'Compte-titres'],
    [PORTFOLIO_ACCOUNT_KINDS.crypto, 'Portefeuille crypto'],
    [PORTFOLIO_ACCOUNT_KINDS.livretA, 'Livret A'],
  ])(
    'uses a type-aware account name placeholder for %s',
    (kind, placeholder) => {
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
        screen.getByRole('textbox', { name: /Nom du compte/i }),
      ).toHaveAttribute('placeholder', placeholder);
    },
  );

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
        'Type verrouillé après ajout de supports, opérations ou valorisations.',
      ),
    ).toBeVisible();
  });

  it('shows guided contract fields for term deposit accounts', () => {
    render(
      <AddPortfolioAccountForm
        action={noopAction}
        initialValues={{
          institution: '',
          kind: PORTFOLIO_ACCOUNT_KINDS.termDeposit,
          name: '',
        }}
      />,
    );

    expect(
      screen.getByText('Conditions du compte à terme'),
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(/Capital placé/i, { selector: 'input' }),
    ).toHaveAttribute('name', 'termDepositPrincipalAmount');
    expect(
      screen.queryByLabelText(/Valeur actuelle/i, { selector: 'input' }),
    ).not.toBeInTheDocument();
    expect(screen.getByPlaceholderText('3,25')).toHaveAttribute(
      'name',
      'termDepositAnnualGrossRate',
    );
    expect(screen.getByLabelText('Date d’échéance')).toBeInTheDocument();
    expect(
      screen.getByRole('combobox', { name: 'Versement des intérêts' }),
    ).toHaveTextContent('À l’échéance');
    expect(
      screen.getByLabelText(/Retrait avant échéance/i),
    ).toBeInTheDocument();
  });

  it('shows an interest details field when term deposit interest payment is other', () => {
    render(
      <AddPortfolioAccountForm
        action={noopAction}
        initialValues={{
          institution: '',
          kind: PORTFOLIO_ACCOUNT_KINDS.termDeposit,
          name: '',
          termDepositInterestPaymentFrequency: 'OTHER',
        }}
      />,
    );

    expect(
      screen.getByLabelText(/Précision sur les intérêts/i),
    ).toHaveAttribute('name', 'termDepositInterestPaymentDetails');
  });

  it('does not show term deposit contract fields for other account types', () => {
    render(
      <AddPortfolioAccountForm
        action={noopAction}
        initialValues={{
          institution: '',
          kind: PORTFOLIO_ACCOUNT_KINDS.livretA,
          name: '',
        }}
      />,
    );

    expect(
      screen.queryByText('Conditions du compte à terme'),
    ).not.toBeInTheDocument();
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

    expect(screen.getByLabelText("Date d'ouverture")).toHaveValue('12/04/2021');
    expect(container.querySelector('input[name="openedAt"]')).toHaveValue(
      '2021-04-12',
    );
  });

  it('passes the success state to callers after account creation', async () => {
    const onSuccess = jest.fn();
    const action = async (): Promise<PortfolioAccountFormState> => ({
      accountId: 'account-created',
      focusField: null,
      message: 'Compte ajouté.',
      nameError: null,
      openedAtError: null,
      status: 'success',
    });

    const { container } = render(
      <AddPortfolioAccountForm action={action} onSuccess={onSuccess} />,
    );

    fireEvent.submit(container.querySelector('form')!);

    await waitFor(() => {
      expect(onSuccess).toHaveBeenCalledWith(
        expect.objectContaining({ accountId: 'account-created' }),
      );
    });
  });

  it('blocks editing an opening date after existing account history before submitting', async () => {
    const action = jest.fn(
      async (): Promise<PortfolioAccountFormState> => ({
        focusField: null,
        message: 'Compte mis à jour.',
        nameError: null,
        openedAtError: null,
        status: 'success',
      }),
    );

    const { container } = render(
      <AddPortfolioAccountForm
        action={action}
        initialValues={{
          accountId: 'account-1',
          earliestHistoricalDataDate: '2021-06-15',
          institution: 'Boursobank',
          kind: PORTFOLIO_ACCOUNT_KINDS.pea,
          name: 'PEA principal',
          openedAt: '2021-07-01',
        }}
      />,
    );

    fireEvent.submit(container.querySelector('form')!);

    await waitFor(() => {
      expect(
        screen.getByText(
          "La date d'ouverture doit être antérieure ou égale à la première opération ou valorisation déjà enregistrée",
        ),
      ).toBeVisible();
    });
    expect(action).not.toHaveBeenCalled();
  });

  it('opens upgrade choices for quota errors', async () => {
    const action = async (): Promise<PortfolioAccountFormState> => ({
      accountId: null,
      focusField: null,
      message: BILLING_QUOTA_ERROR_MESSAGES.portfolioAccounts,
      nameError: null,
      openedAtError: null,
      status: 'error',
    });

    const { container } = render(<AddPortfolioAccountForm action={action} />);

    fireEvent.submit(container.querySelector('form')!);

    await waitFor(() => {
      expect(
        screen.getByRole('link', { name: /Choisir Essentiel/i }),
      ).toHaveAttribute(
        'href',
        '/checkout/plan?plan=ESSENTIAL&interval=annual',
      );
    });
    expect(screen.getByRole('link', { name: /Choisir Pro/i })).toHaveAttribute(
      'href',
      '/checkout/plan?plan=PRO&interval=annual',
    );
    expect(
      screen.queryByText(BILLING_QUOTA_ERROR_MESSAGES.portfolioAccounts),
    ).not.toBeInTheDocument();
  });
});
