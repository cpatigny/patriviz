import { describe, expect, it } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';

import { getDuplicateElementIds } from '@/tests/support/dom';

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
  hasLinkedHistory: true,
  holdingMetric: 'QUANTITY' as const,
  holdingValue: '2.00000000',
  id: 'position-1',
  isin: 'LU1681043599',
  label: 'Amundi MSCI World ETF',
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

    const dateInput = screen.getByRole('textbox', {
      name: /Date de/i,
    });

    expect(dateInput).toHaveValue('29/04/2026');
    expect(screen.getByText(/Impact de l.op.ration/i)).toBeVisible();
    expect(
      screen.getByText(/Ajoute un versement au solde esp.ces du compte/i),
    ).toBeVisible();
  });

  it('uses a realistic amount placeholder for cash deposits', () => {
    render(
      <AddPortfolioTransactionForm
        action={noopAction}
        accountKind="PEA"
        initialValues={initialValues}
        positions={[]}
      />,
    );

    expect(
      screen.getByRole('spinbutton', { name: /Montant/i }),
    ).toHaveAttribute('placeholder', '1000');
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
      name: /Ouvrir le calendrier pour Date de/i,
    });

    fireEvent.click(dateTrigger);

    expect(dateTrigger).toHaveAttribute('aria-expanded', 'true');
  });

  it('shows an inline error when the operation date is before account opening', () => {
    render(
      <AddPortfolioTransactionForm
        action={noopAction}
        accountKind="PEA"
        accountOpenedAt="2026-05-01"
        initialValues={initialValues}
        positions={[]}
      />,
    );

    expect(
      screen.getByText(/La date ne peut pas.*ouverture du compte/i),
    ).toBeVisible();
    expect(screen.getByRole('button', { name: 'Ajouter' })).toBeDisabled();
    expect(screen.getByRole('textbox', { name: /Date de/i })).toHaveAttribute(
      'aria-invalid',
      'true',
    );
  });

  it('shows an inline error when the operation date is in the future', () => {
    render(
      <AddPortfolioTransactionForm
        action={noopAction}
        accountKind="PEA"
        initialValues={{
          ...initialValues,
          executedAt: '9999-12-31',
        }}
        positions={[]}
      />,
    );

    expect(screen.getByText(/La date ne peut pas.*futur/i)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Ajouter' })).toBeDisabled();
    expect(screen.getByRole('textbox', { name: /Date de/i })).toHaveAttribute(
      'aria-invalid',
      'true',
    );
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
    expect(
      screen.getByText(
        /Ajoute un achat sur ce support, réduit le solde espèces et met à jour le prix de revient/i,
      ),
    ).toBeVisible();
  });

  it('keeps field ids unique when several transaction forms are mounted', () => {
    const { container } = render(
      <>
        <AddPortfolioTransactionForm
          action={noopAction}
          accountKind="PEA"
          initialValues={{
            ...initialValues,
            kind: 'BUY',
            positionId: 'position-1',
          }}
          positions={[seededPosition]}
        />
        <AddPortfolioTransactionForm
          action={noopAction}
          accountKind="PEA"
          initialValues={{
            ...initialValues,
            kind: 'BUY',
            positionId: 'position-1',
            transactionId: 'transaction-2',
          }}
          positions={[seededPosition]}
        />
      </>,
    );

    expect(getDuplicateElementIds(container)).toEqual([]);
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
        positions={[
          {
            ...seededPosition,
            assetType: 'CRYPTO',
          },
        ]}
      />,
    );

    expect(screen.getByLabelText('Support concerné')).toBeVisible();
    expect(screen.getByRole('spinbutton', { name: /Montant/i })).toBeVisible();
    expect(screen.queryByLabelText('Prix unitaire')).toBeNull();
  });

  it('shows a warning when a position-linked operation is selected with no positions', () => {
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

    expect(screen.getByText('Aucun support disponible')).toBeVisible();
    expect(
      screen.getByText(
        'Créez d’abord un support dans ce compte pour enregistrer une position initiale, un achat, une vente ou un revenu.',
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
      screen.getByRole('combobox', { name: /Type d’opération/i }),
    );

    expect(screen.getByText('Compte')).toBeVisible();
    expect(screen.getByText('Support')).toBeVisible();
  });

  it('uses support wording for employee savings operation choices and notices', () => {
    render(
      <AddPortfolioTransactionForm
        action={noopAction}
        accountKind="PEE"
        initialValues={{
          ...initialValues,
          kind: 'BUY',
        }}
        positions={[]}
      />,
    );

    expect(screen.getByText('Aucun support disponible')).toBeVisible();
    expect(
      screen.getByText(
        "Ajoutez d'abord un support dans ce compte pour enregistrer un versement, un arbitrage, un retrait ou une distribution.",
      ),
    ).toBeVisible();

    fireEvent.click(
      screen.getByRole('combobox', { name: /Type d’opération/i }),
    );

    expect(screen.getByText('Support')).toBeVisible();
    expect(screen.getAllByText('Versement')).not.toHaveLength(0);
    expect(screen.getByText('Déblocage')).toBeVisible();
  });

  it('uses balance wording and hides the target field for bank savings operations', () => {
    const { container } = render(
      <AddPortfolioTransactionForm
        action={noopAction}
        accountKind="LIVRET_A"
        initialValues={{
          ...initialValues,
          kind: 'POSITION_OPENING',
          positionId: 'position-1',
        }}
        positions={[
          {
            ...seededPosition,
            assetType: 'CASH',
            holdingMetric: 'AMOUNT',
            holdingValue: '1200.00',
            label: 'Solde Livret A',
            symbol: null,
          },
        ]}
      />,
    );

    fireEvent.click(
      screen.getByRole('combobox', { name: /Type d’opération/i }),
    );

    expect(screen.queryByText('Compte')).toBeNull();
    expect(screen.getByText('Solde')).toBeVisible();
    expect(screen.getAllByText('Solde initial')).not.toHaveLength(0);
    expect(screen.getByText('Versement')).toBeVisible();
    expect(screen.getByText('Retrait')).toBeVisible();
    expect(screen.getByText('Intérêt')).toBeVisible();
    expect(
      screen.getByPlaceholderText('Solde initial avant le début du suivi...'),
    ).toBeVisible();
    expect(
      screen.getByText(/Définit le solde de départ du suivi/i),
    ).toBeVisible();
    expect(screen.queryByLabelText('Solde concerné')).not.toBeInTheDocument();
    expect(container.querySelector('input[name="positionId"]')).toHaveAttribute(
      'value',
      'position-1',
    );
  });

  it('asks for quantity and current value on PEA opening positions', () => {
    render(
      <AddPortfolioTransactionForm
        action={noopAction}
        accountKind="PEA"
        initialValues={{
          ...initialValues,
          kind: 'POSITION_OPENING',
          positionId: 'position-1',
        }}
        positions={[seededPosition]}
      />,
    );

    expect(screen.getByRole('spinbutton', { name: /Quantité/i })).toBeVisible();
    expect(
      screen.getByRole('spinbutton', {
        name: /Valeur actuelle de la ligne/i,
      }),
    ).toBeVisible();
    expect(
      screen.getByRole('spinbutton', {
        name: /Valeur actuelle de la ligne/i,
      }),
    ).toHaveAttribute('placeholder', '1024.60');
  });

  it('asks for crypto quantity and current total value on opening positions', () => {
    render(
      <AddPortfolioTransactionForm
        action={noopAction}
        accountKind="CRYPTO"
        initialValues={{
          ...initialValues,
          kind: 'POSITION_OPENING',
          positionId: 'position-1',
        }}
        positions={[
          {
            ...seededPosition,
            assetType: 'CRYPTO',
            holdingValue: '0.00000000',
            isin: null,
            label: 'Bitcoin',
            symbol: 'BTC',
          },
        ]}
      />,
    );

    expect(
      screen.getByRole('spinbutton', { name: /Quantité crypto/i }),
    ).toBeVisible();
    expect(
      screen.getByRole('spinbutton', { name: /Valeur actuelle totale/i }),
    ).toHaveAttribute('placeholder', '6400');
  });

  it('uses term deposit wording for the initial funding movement', () => {
    render(
      <AddPortfolioTransactionForm
        action={noopAction}
        accountKind="TERM_DEPOSIT"
        initialValues={{
          ...initialValues,
          kind: 'POSITION_OPENING',
          positionId: 'position-1',
        }}
        positions={[
          {
            ...seededPosition,
            assetType: 'CASH',
            holdingMetric: 'AMOUNT',
            holdingValue: '5000.00',
            label: 'Valeur du compte',
            symbol: null,
          },
        ]}
      />,
    );

    fireEvent.click(
      screen.getByRole('combobox', { name: /Type d’opération/i }),
    );

    expect(screen.getAllByText('Versement initial')).not.toHaveLength(0);
    expect(screen.queryByText('Valeur actuelle')).not.toBeInTheDocument();
    expect(
      screen.getByPlaceholderText('Versement initial du compte à terme...'),
    ).toBeVisible();
    expect(
      screen.getByText(
        'Le versement initial sert à retracer les mouvements. La valeur affichée dans le patrimoine et les analyses se saisit ensuite avec Ajouter la valeur du compte.',
      ),
    ).toBeVisible();
  });

  it('infers the only bank savings balance when no initial target is provided', () => {
    const { container } = render(
      <AddPortfolioTransactionForm
        action={noopAction}
        accountKind="LIVRET_A"
        initialValues={{
          ...initialValues,
          kind: 'BUY',
          positionId: '',
        }}
        positions={[
          {
            ...seededPosition,
            assetType: 'CASH',
            holdingMetric: 'AMOUNT',
            holdingValue: '1200.00',
            id: 'position-balance',
            label: 'Solde Livret A',
            symbol: null,
          },
        ]}
      />,
    );

    expect(screen.queryByLabelText('Solde concerné')).not.toBeInTheDocument();
    expect(
      screen.getByText(/Ajoute un versement dans les mouvements du compte/i),
    ).toBeVisible();
    expect(container.querySelector('input[name="positionId"]')).toHaveAttribute(
      'value',
      'position-balance',
    );
    expect(screen.getByRole('spinbutton', { name: /Montant/i })).toBeVisible();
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
    expect(
      screen.getByText(
        /Ajoute un investissement sur ce support et met à jour le montant investi/i,
      ),
    ).toBeVisible();
  });

  it('does not preselect a support for generic assurance-vie operations', () => {
    render(
      <AddPortfolioTransactionForm
        action={noopAction}
        accountKind="LIFE_INSURANCE"
        initialValues={{
          ...initialValues,
          kind: 'BUY',
          positionId: '',
        }}
        positions={[
          {
            ...seededPosition,
            assetType: 'FUND',
            holdingMetric: 'AMOUNT',
            holdingValue: '1000.00',
            label: 'Fonds euros Suravenir',
            symbol: null,
          },
          {
            ...seededPosition,
            assetType: 'FUND',
            holdingMetric: 'AMOUNT',
            holdingValue: '500.00',
            id: 'position-2',
            label: 'UC World',
            symbol: null,
          },
        ]}
      />,
    );

    expect(screen.getByLabelText('Support concerné')).toHaveValue('');
    expect(screen.queryByText('Fonds euros Suravenir')).not.toBeInTheDocument();
  });

  it('shows an amount-based opening form for assurance-vie accounts', () => {
    render(
      <AddPortfolioTransactionForm
        action={noopAction}
        accountKind="LIFE_INSURANCE"
        initialValues={{
          ...initialValues,
          kind: 'POSITION_OPENING',
          positionId: 'position-1',
        }}
        positions={[seededPosition]}
      />,
    );

    expect(screen.getByRole('spinbutton', { name: /Montant/i })).toBeVisible();
    expect(screen.queryByRole('spinbutton', { name: /Quantité/i })).toBeNull();
    expect(screen.queryByLabelText('Prix unitaire')).toBeNull();
    expect(
      screen.getByPlaceholderText(
        'Position initiale du support avant le début du suivi...',
      ),
    ).toBeVisible();
  });

  it('uses integer quantity controls for PEA trades', () => {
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

    const quantityInput = screen.getByRole('spinbutton', {
      name: /Quantité/i,
    });
    const amountInput = screen.getByRole('spinbutton', {
      name: /Montant total de l'ordre/i,
    });

    expect(quantityInput).toHaveAttribute('min', '1');
    expect(quantityInput).toHaveAttribute('step', '1');
    expect(quantityInput).toHaveAttribute('placeholder', '2');
    expect(amountInput).toHaveAttribute('min', '0.01');
    expect(amountInput).toHaveAttribute('step', '0.01');
    expect(amountInput).toHaveAttribute('placeholder', '1024.60');
    expect(screen.queryByLabelText('Prix unitaire')).toBeNull();
  });

  it('uses amount controls for PEA fund trades', () => {
    render(
      <AddPortfolioTransactionForm
        action={noopAction}
        accountKind="PEA"
        initialValues={{
          ...initialValues,
          kind: 'BUY',
          positionId: 'position-1',
        }}
        positions={[
          {
            ...seededPosition,
            assetType: 'FUND',
            holdingMetric: 'AMOUNT',
            holdingValue: '500.00',
            label: 'Fonds daté',
            symbol: null,
          },
        ]}
      />,
    );

    expect(screen.getByRole('spinbutton', { name: /Montant/i })).toBeVisible();
    expect(screen.queryByRole('spinbutton', { name: /Quantité/i })).toBeNull();
    expect(screen.queryByLabelText('Prix unitaire')).toBeNull();
  });

  it('uses part controls for PEA SCPI trades', () => {
    render(
      <AddPortfolioTransactionForm
        action={noopAction}
        accountKind="PEA"
        initialValues={{
          ...initialValues,
          kind: 'BUY',
          positionId: 'position-1',
        }}
        positions={[
          {
            ...seededPosition,
            assetType: 'SCPI',
            holdingValue: '4.00000000',
            label: 'SCPI Corum Origin',
            symbol: null,
          },
        ]}
      />,
    );

    const quantityInput = screen.getByRole('spinbutton', {
      name: /Nombre de parts/i,
    });
    const amountInput = screen.getByRole('spinbutton', {
      name: /Montant total de l'ordre/i,
    });

    expect(quantityInput).toHaveAttribute('min', '1');
    expect(quantityInput).toHaveAttribute('step', '1');
    expect(quantityInput).toHaveAttribute('placeholder', '5');
    expect(amountInput).toHaveAttribute('min', '0.01');
    expect(amountInput).toHaveAttribute('step', '0.01');
    expect(amountInput).toHaveAttribute('placeholder', '5675');
    expect(screen.queryByLabelText('Prix par part')).toBeNull();
  });

  it('uses obligation controls for PEA bond trades', () => {
    render(
      <AddPortfolioTransactionForm
        action={noopAction}
        accountKind="PEA"
        initialValues={{
          ...initialValues,
          kind: 'BUY',
          positionId: 'position-1',
        }}
        positions={[
          {
            ...seededPosition,
            assetType: 'BOND',
            holdingValue: '2.00000000',
            label: 'OAT 2034',
            symbol: null,
          },
        ]}
      />,
    );

    expect(
      screen.getByRole('spinbutton', { name: /Nombre d'obligations/i }),
    ).toHaveAttribute('placeholder', '3');
    expect(
      screen.getByRole('spinbutton', { name: /Montant total de l'ordre/i }),
    ).toHaveAttribute('placeholder', '2500');
    expect(screen.queryByLabelText('Prix par obligation')).toBeNull();
  });

  it('limits sell quantity to the selected current holding', () => {
    render(
      <AddPortfolioTransactionForm
        action={noopAction}
        accountKind="PEA"
        initialValues={{
          ...initialValues,
          kind: 'SELL',
          positionId: 'position-1',
        }}
        positions={[seededPosition]}
      />,
    );

    expect(
      screen.getByRole('spinbutton', { name: /Quantité/i }),
    ).toHaveAttribute('max', '2.00000000');
  });

  it('explains why an entered sell quantity cannot exceed the selected holding', () => {
    render(
      <AddPortfolioTransactionForm
        action={noopAction}
        accountKind="PEA"
        initialValues={{
          ...initialValues,
          kind: 'SELL',
          positionId: 'position-1',
        }}
        positions={[seededPosition]}
      />,
    );

    fireEvent.change(screen.getByRole('spinbutton', { name: /Quantité/i }), {
      target: { value: '3' },
    });

    expect(
      screen.getByText('Vente supérieure au support détenu'),
    ).toBeVisible();
    expect(
      screen.getByText(
        "Vous essayez de vendre plus que la quantité actuellement détenue sur ce support : 2. Diminuez la vente ou corrigez d'abord les opérations d'achat et de vente enregistrées.",
      ),
    ).toBeVisible();
  });

  it('warns when selling a position with no current holding', () => {
    render(
      <AddPortfolioTransactionForm
        action={noopAction}
        accountKind="PEA"
        initialValues={{
          ...initialValues,
          kind: 'SELL',
          positionId: 'position-1',
        }}
        positions={[
          {
            ...seededPosition,
            holdingValue: '0.00000000',
          },
        ]}
      />,
    );

    expect(screen.getByText('Support non détenu actuellement')).toBeVisible();
    expect(
      screen.getByText(
        "Ce support n'a pas de détention actuelle. Vérifiez les opérations existantes avant d'enregistrer une vente.",
      ),
    ).toBeVisible();
  });

  it('uses amount and decimal quantity controls for crypto trades', () => {
    render(
      <AddPortfolioTransactionForm
        action={noopAction}
        accountKind="CRYPTO"
        initialValues={{
          ...initialValues,
          kind: 'BUY',
          positionId: 'position-1',
        }}
        positions={[
          {
            ...seededPosition,
            assetType: 'CRYPTO',
          },
        ]}
      />,
    );

    const quantityInput = screen.getByRole('spinbutton', {
      name: /Quantité/i,
    });
    const amountInput = screen.getByRole('spinbutton', { name: /Montant/i });

    expect(amountInput).toHaveAttribute('min', '0.01');
    expect(amountInput).toHaveAttribute('step', '0.01');
    expect(quantityInput).toHaveAttribute('min', '0.00000001');
    expect(quantityInput).toHaveAttribute('step', 'any');
    expect(quantityInput).toHaveAttribute('placeholder', '0.025');
    expect(
      screen.queryByRole('spinbutton', { name: /Prix unitaire/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByPlaceholderText(
        'Achat au comptant, renforcement progressif...',
      ),
    ).toBeVisible();
  });

  it('uses the dividend placeholder for stock income operations', () => {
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

    expect(screen.getByText('Libellé')).toBeVisible();
    expect(
      screen.getByPlaceholderText(
        'Dividende Air Liquide, revenu de support...',
      ),
    ).toBeVisible();
  });

  it('uses coupon wording for bond income operations', () => {
    render(
      <AddPortfolioTransactionForm
        action={noopAction}
        accountKind="PEA"
        initialValues={{
          ...initialValues,
          kind: 'DIVIDEND',
          positionId: 'position-1',
        }}
        positions={[
          {
            ...seededPosition,
            assetType: 'BOND',
            label: 'OAT 2034',
            symbol: null,
          },
        ]}
      />,
    );

    expect(
      screen.getByRole('combobox', { name: /Type d’opération/i }),
    ).toHaveTextContent('Coupon');
    expect(
      screen.getByPlaceholderText('Coupon obligataire OAT, intérêt annuel...'),
    ).toBeVisible();
  });

  it('uses the note label and life-insurance sell placeholder for trades', () => {
    render(
      <AddPortfolioTransactionForm
        action={noopAction}
        accountKind="LIFE_INSURANCE"
        initialValues={{
          ...initialValues,
          kind: 'SELL',
          positionId: 'position-1',
        }}
        positions={[seededPosition]}
      />,
    );

    expect(screen.getByText('Note')).toBeVisible();
    expect(
      screen.getByPlaceholderText(
        'Rachat partiel, arbitrage sortant, désinvestissement...',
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
      screen.getByRole('combobox', { name: /Type d’opération/i }),
    );

    expect(screen.queryByText('Dividende')).toBeNull();
    expect(screen.getAllByText('Achat')).not.toHaveLength(0);
    expect(screen.getByText('Vente')).toBeVisible();
  });

  it('offers splits and reverse splits in the regular operation type list', () => {
    const onCorporateActionKindSelected = jest.fn();
    render(
      <AddPortfolioTransactionForm
        action={noopAction}
        accountKind="PEA"
        initialValues={initialValues}
        onCorporateActionKindSelected={onCorporateActionKindSelected}
        positions={[{ ...seededPosition, assetType: 'STOCK' }]}
      />,
    );

    fireEvent.click(
      screen.getByRole('combobox', { name: /Type d’opération/i }),
    );

    expect(screen.getByText('Opérations sur titres')).toBeVisible();
    expect(screen.getByText('Fractionnement')).toBeVisible();
    expect(screen.getByText('Regroupement')).toBeVisible();

    fireEvent.click(screen.getByRole('option', { name: 'Fractionnement' }));
    expect(onCorporateActionKindSelected).toHaveBeenCalledWith('SPLIT');
  });

  it('hides raw arbitrage rows from the generic operation type list', () => {
    render(
      <AddPortfolioTransactionForm
        action={noopAction}
        accountKind="LIFE_INSURANCE"
        initialValues={{
          ...initialValues,
          kind: 'BUY',
          positionId: 'position-1',
        }}
        positions={[
          {
            ...seededPosition,
            assetType: 'FUND',
            holdingMetric: 'AMOUNT',
            holdingValue: '1000.00',
            symbol: null,
          },
        ]}
      />,
    );

    fireEvent.click(
      screen.getByRole('combobox', { name: /Type d’opération/i }),
    );

    expect(screen.queryByText('Arbitrage entrant')).toBeNull();
    expect(screen.queryByText('Arbitrage sortant')).toBeNull();
  });

  it('does not offer income for a selected crypto position in a PEA account', () => {
    render(
      <AddPortfolioTransactionForm
        action={noopAction}
        accountKind="PEA"
        initialValues={{
          ...initialValues,
          kind: 'BUY',
          positionId: 'position-1',
        }}
        positions={[
          {
            ...seededPosition,
            assetType: 'CRYPTO',
            label: 'Bitcoin',
            symbol: 'BTC',
          },
        ]}
      />,
    );

    fireEvent.click(
      screen.getByRole('combobox', { name: /Type d’opération/i }),
    );

    expect(screen.queryByText('Dividende')).toBeNull();
    expect(screen.queryByText('Revenu')).toBeNull();
    expect(screen.getAllByText('Achat')).not.toHaveLength(0);
    expect(screen.getByText('Vente')).toBeVisible();
  });

  it('renders a custom submit label for edit flows', () => {
    render(
      <AddPortfolioTransactionForm
        action={noopAction}
        accountKind="PEA"
        initialValues={{
          ...initialValues,
          kind: 'BUY',
          positionId: 'position-1',
          transactionId: 'transaction-1',
        }}
        positions={[seededPosition]}
        submitLabel="Enregistrer"
        successMode="close"
      />,
    );

    expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeVisible();
  });

  it('keeps SCPI edit fields from the transaction snapshot when the position is no longer active', () => {
    render(
      <AddPortfolioTransactionForm
        action={noopAction}
        accountKind="PEA"
        initialValues={{
          ...initialValues,
          amount: '3405.00',
          kind: 'BUY',
          positionAssetType: 'SCPI',
          positionId: 'archived-position-1',
          positionLabel: 'SCPI Corum Origin',
          quantity: '3',
          transactionId: 'transaction-1',
        }}
        positions={[]}
        submitLabel="Enregistrer"
        successMode="close"
      />,
    );

    expect(screen.getByText('Support absent du suivi courant')).toBeVisible();
    expect(
      screen.getByText(
        "Cette opération reste liée à SCPI Corum Origin. Le formulaire conserve le type enregistré sur l'opération pour afficher les bons champs.",
      ),
    ).toBeVisible();
    expect(
      screen.getByRole('spinbutton', { name: /Nombre de parts/i }),
    ).toHaveValue(3);
    expect(
      screen.getByRole('spinbutton', { name: /Montant total de l'ordre/i }),
    ).toHaveValue(3405);
    expect(screen.queryByLabelText('Prix par part')).toBeNull();
  });

  it('keeps amount-based edit fields from the transaction snapshot when the position is no longer active', () => {
    render(
      <AddPortfolioTransactionForm
        action={noopAction}
        accountKind="PEA"
        initialValues={{
          ...initialValues,
          amount: '250.00',
          kind: 'BUY',
          positionAssetType: 'FUND',
          positionId: 'archived-position-2',
          positionLabel: 'Fonds daté',
          transactionId: 'transaction-2',
        }}
        positions={[]}
        submitLabel="Enregistrer"
        successMode="close"
      />,
    );

    expect(screen.getByText('Support absent du suivi courant')).toBeVisible();
    expect(screen.getByRole('spinbutton', { name: /Montant/i })).toHaveValue(
      250,
    );
    expect(screen.queryByRole('spinbutton', { name: /Quantité/i })).toBeNull();
    expect(screen.queryByLabelText('Prix unitaire')).toBeNull();
  });
});
