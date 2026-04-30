import { describe, expect, it } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';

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
  feeAmount: '',
  kind: 'CASH_DEPOSIT',
  positionId: '',
  quantity: '',
  unitPrice: '',
};

const seededPosition = {
  assetType: 'ETF' as const,
  createdAt: new Date('2026-04-10T10:00:00.000Z'),
  id: 'position-1',
  isin: 'LU1681043599',
  label: 'Amundi MSCI World ETF',
  quantity: '2',
  symbol: 'CW8',
  updatedAt: new Date('2026-04-10T10:00:00.000Z'),
};

const noopAction = async (
  state: PortfolioTransactionFormState,
): Promise<PortfolioTransactionFormState> => state;

describe('AddPortfolioTransactionForm', () => {
  it('shows the initial operation date in the date picker trigger', () => {
    render(
      <AddPortfolioTransactionForm
        action={noopAction}
        accountKind="PEA"
        initialValues={initialValues}
        positions={[]}
      />,
    );

    const dateTrigger = screen.getByRole('button', {
      name: 'Date de l’opération (requis)',
    });

    expect(dateTrigger).toHaveTextContent('29/04/2026');
  });

  it('opens the calendar popover when the trigger is clicked', () => {
    render(
      <AddPortfolioTransactionForm
        action={noopAction}
        accountKind="PEA"
        initialValues={initialValues}
        positions={[]}
      />,
    );

    const dateTrigger = screen.getByRole('button', {
      name: 'Date de l’opération (requis)',
    });

    fireEvent.click(dateTrigger);

    expect(dateTrigger).toHaveAttribute('aria-expanded', 'true');
  });

  it('shows the selected position summary for an achat', () => {
    render(
      <AddPortfolioTransactionForm
        action={noopAction}
        accountKind="PEA"
        initialValues={{
          ...initialValues,
          kind: 'BUY',
          positionId: 'position-1',
        }}
        positions={[seededPosition]}
      />,
    );

    expect(screen.getByText(/ETF · CW8 · LU1681043599/)).toBeVisible();
    expect(screen.getByRole('spinbutton', { name: /Quantité/i })).toBeVisible();
  });

  it('shows the combobox input for a dividende', () => {
    render(
      <AddPortfolioTransactionForm
        action={noopAction}
        accountKind="PEA"
        initialValues={{
          ...initialValues,
          kind: 'DIVIDEND',
          positionId: 'position-1',
        }}
        positions={[seededPosition]}
      />,
    );

    expect(screen.getByLabelText('Position concernée')).toBeVisible();
    expect(screen.getByRole('spinbutton', { name: /Montant/i })).toBeVisible();
    expect(screen.queryByLabelText('Prix unitaire')).toBeNull();
  });

  it('shows a notice when a position-linked operation is selected with no positions', () => {
    render(
      <AddPortfolioTransactionForm
        action={noopAction}
        accountKind="PEA"
        initialValues={{
          ...initialValues,
          kind: 'BUY',
        }}
        positions={[]}
      />,
    );

    expect(screen.getByText('Aucune position disponible')).toBeVisible();
    expect(
      screen.getByText(
        'Créez d’abord une position dans ce compte pour enregistrer un achat, une vente ou un dividende.',
      ),
    ).toBeVisible();
  });

  it('groups operation kinds by account and position when the select is opened', () => {
    render(
      <AddPortfolioTransactionForm
        action={noopAction}
        accountKind="PEA"
        initialValues={initialValues}
        positions={[seededPosition]}
      />,
    );

    fireEvent.click(
      screen.getByRole('combobox', { name: /Type d.opération/i }),
    );

    expect(screen.getByText('Compte')).toBeVisible();
    expect(screen.getByText('Position')).toBeVisible();
  });

  it('shows an amount-based buy form for assurance-vie accounts', () => {
    render(
      <AddPortfolioTransactionForm
        action={noopAction}
        accountKind="LIFE_INSURANCE"
        initialValues={{
          ...initialValues,
          kind: 'BUY',
          positionId: 'position-1',
        }}
        positions={[seededPosition]}
      />,
    );

    expect(screen.getByRole('spinbutton', { name: /Montant/i })).toBeVisible();
    expect(screen.queryByLabelText('Prix unitaire')).toBeNull();
    expect(screen.queryByRole('spinbutton', { name: /Quantité/i })).toBeNull();
    expect(
      screen.getByPlaceholderText(
        'Versement sur fonds euros, investissement sur une UC...',
      ),
    ).toBeVisible();
  });

  it('does not offer dividende in the crypto operation type list', () => {
    render(
      <AddPortfolioTransactionForm
        action={noopAction}
        accountKind="CRYPTO"
        initialValues={initialValues}
        positions={[seededPosition]}
      />,
    );

    fireEvent.click(
      screen.getByRole('combobox', { name: /Type d.opération/i }),
    );

    expect(screen.queryByText('Dividende')).toBeNull();
    expect(screen.getByText('Achat')).toBeVisible();
    expect(screen.getByText('Vente')).toBeVisible();
  });
});
