import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { AddPortfolioCorporateActionDialog } from './add-portfolio-corporate-action-dialog';

jest.mock('../_actions/corporate-action-actions', () => ({
  createPortfolioCorporateActionAction: jest.fn(async () => ({
    message: null,
    status: 'idle',
  })),
  updatePortfolioCorporateActionAction: jest.fn(async () => ({
    message: null,
    status: 'idle',
  })),
}));

jest.mock('../_hooks/use-account-detail-mutation-dialog', () => ({
  useAccountDetailMutationDialog: () => ({
    closeAndRefresh: jest.fn(),
    dialogOpen: true,
    setDialogOpen: jest.fn(),
  }),
}));

const position = {
  assetType: 'STOCK' as const,
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  hasHoldingHistory: true,
  hasLinkedHistory: true,
  holdingMetric: 'QUANTITY' as const,
  holdingValue: '10.00000000',
  id: 'position-1',
  isin: null,
  isArchived: false,
  label: 'Action Test',
  symbol: 'TEST',
  updatedAt: new Date('2026-01-01T00:00:00.000Z'),
};

describe('AddPortfolioCorporateActionDialog', () => {
  it('updates the normalized calculated quantity when the ratio changes', () => {
    render(
      <AddPortfolioCorporateActionDialog
        accountId="account-1"
        accountKind="PEA"
        positions={[position]}
        transactionLimitReached={false}
      />,
    );

    expect(screen.getByText('20')).toBeVisible();
    fireEvent.change(screen.getByLabelText(/Nouvelles parts dans le ratio/), {
      target: { value: '3' },
    });
    fireEvent.change(screen.getByLabelText(/Anciennes parts dans le ratio/), {
      target: { value: '2' },
    });
    expect(screen.getByText('15')).toBeVisible();
    expect(screen.getByLabelText(/Quantité réellement créditée/)).toHaveValue(
      '',
    );
    const oldPartsInput = screen.getByLabelText(
      /Anciennes parts dans le ratio/,
    );
    const newPartsInput = screen.getByLabelText(
      /Nouvelles parts dans le ratio/,
    );
    expect(
      oldPartsInput.compareDocumentPosition(newPartsInput) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    for (const label of [
      'Type d’opération',
      'Support concerné',
      'Nouvelles parts dans le ratio',
      'Anciennes parts dans le ratio',
      'Date d’effet',
    ]) {
      expect(screen.getByText(label).closest('label')).toHaveTextContent('*');
    }
    expect(screen.queryByText('SPLIT')).not.toBeInTheDocument();
  });

  it('explains invalid decimal ratios instead of showing an unexplained empty result', () => {
    render(
      <AddPortfolioCorporateActionDialog
        accountId="account-1"
        accountKind="PEA"
        initialKind="REVERSE_SPLIT"
        positions={[{ ...position, holdingValue: '37.00000000' }]}
        transactionLimitReached={false}
      />,
    );

    fireEvent.change(screen.getByLabelText(/Nouvelles parts dans le ratio/), {
      target: { value: '3.7' },
    });
    fireEvent.change(screen.getByLabelText(/Anciennes parts dans le ratio/), {
      target: { value: '37' },
    });

    expect(
      screen.getByText(/uniquement des nombres entiers positifs/i),
    ).toBeVisible();
    expect(screen.getByText('Ratio à corriger')).toBeVisible();
    expect(
      screen.getByText(/Ne saisissez pas le nombre total de parts/i),
    ).toBeVisible();
  });

  it('keeps an explicitly reported quantity when editing', () => {
    render(
      <AddPortfolioCorporateActionDialog
        accountId="account-1"
        accountKind="PEA"
        positions={[position]}
        transactionLimitReached={false}
        action={{
          createdAt: new Date('2026-02-01T00:00:00.000Z'),
          description: null,
          effectiveAt: new Date('2026-02-01T00:00:00.000Z'),
          externalId: null,
          id: 'action-1',
          intradayOrder: 1,
          kind: 'SPLIT',
          portfolioAccountId: 'account-1',
          portfolioPositionId: 'position-1',
          positionLabel: 'Action Test',
          positionSymbol: 'TEST',
          ratioDenominator: 1,
          ratioNumerator: 2,
          resultingQuantity: '19.50000000',
          resultingQuantitySource: 'REPORTED',
          source: 'MANUAL',
          updatedAt: new Date('2026-02-01T00:00:00.000Z'),
        }}
      />,
    );

    expect(screen.getByLabelText(/Quantité réellement créditée/)).toHaveValue(
      '19.50000000',
    );
    expect(screen.getByText('20')).toBeVisible();
  });

  it('restores an existing cash-in-lieu amount when editing', () => {
    render(
      <AddPortfolioCorporateActionDialog
        accountId="account-1"
        accountKind="PEA"
        positions={[{ ...position, holdingValue: '37.00000000' }]}
        transactionLimitReached={false}
        action={{
          cashInLieuAmount: '42.17',
          createdAt: new Date('2026-02-01T00:00:00.000Z'),
          description: null,
          effectiveAt: new Date('2026-02-01T00:00:00.000Z'),
          externalId: null,
          id: 'action-1',
          intradayOrder: 1,
          kind: 'REVERSE_SPLIT',
          portfolioAccountId: 'account-1',
          portfolioPositionId: 'position-1',
          positionLabel: 'Action Test',
          positionSymbol: 'TEST',
          ratioDenominator: 10,
          ratioNumerator: 1,
          resultingQuantity: '3.00000000',
          resultingQuantitySource: 'REPORTED',
          source: 'MANUAL',
          updatedAt: new Date('2026-02-01T00:00:00.000Z'),
        }}
      />,
    );

    expect(
      screen.getByRole('checkbox', {
        name: /J’ai reçu une compensation en espèces/i,
      }),
    ).toBeChecked();
    expect(screen.getByLabelText(/Montant net reçu/)).toHaveValue('42.17');
  });

  it('keeps the complete operation selector available without exposing codes', () => {
    render(
      <AddPortfolioCorporateActionDialog
        accountId="account-1"
        accountKind="PEA"
        initialKind="SPLIT"
        onTransactionKindSelected={jest.fn()}
        positions={[position]}
        transactionLimitReached={false}
      />,
    );

    const operationType = screen.getByRole('combobox', {
      name: 'Type d’opération',
    });
    expect(operationType).toHaveTextContent('Fractionnement');
    expect(operationType).not.toHaveTextContent('SPLIT');

    fireEvent.click(operationType);

    expect(screen.getByRole('option', { name: 'Achat' })).toBeVisible();
    expect(screen.getByRole('option', { name: 'Vente' })).toBeVisible();
    expect(screen.getByRole('option', { name: 'Regroupement' })).toBeVisible();
  });

  it('integrates cash-in-lieu without asking for a separate sale', () => {
    render(
      <AddPortfolioCorporateActionDialog
        accountId="account-1"
        accountKind="PEA"
        initialKind="REVERSE_SPLIT"
        positions={[{ ...position, holdingValue: '37.00000000' }]}
        transactionLimitReached={false}
      />,
    );

    const cashInLieuChoice = screen.getByRole('checkbox', {
      name: /J’ai reçu une compensation en espèces/i,
    });
    expect(cashInLieuChoice).toBeEnabled();
    fireEvent.click(cashInLieuChoice);
    expect(screen.getByText(/Quantité conservée à renseigner/i)).toBeVisible();
    fireEvent.change(screen.getByLabelText(/Quantité réellement créditée/), {
      target: { value: '3' },
    });
    expect(screen.getByText(/différence de 0,7 part/i)).toBeVisible();
    expect(screen.getByText('Fraction compensée par la soulte')).toBeVisible();
    expect(screen.getByText('0,7 part')).toBeVisible();
    expect(screen.getByLabelText(/Montant net reçu/)).toBeRequired();
    expect(screen.getByText(/Ne créez pas une vente séparée/i)).toBeVisible();
  });

  it('uses the shared French date picker instead of a native date input', () => {
    render(
      <AddPortfolioCorporateActionDialog
        accountId="account-1"
        accountKind="PEA"
        positions={[position]}
        transactionLimitReached={false}
      />,
    );

    const dateField = screen.getByRole('textbox', {
      name: /Date d’effet/i,
    });
    expect(dateField).toHaveAttribute('placeholder', 'jj/mm/aaaa');
    expect(dateField).not.toHaveAttribute('type', 'date');
  });

  it('offers explicit same-day placement choices', () => {
    render(
      <AddPortfolioCorporateActionDialog
        accountId="account-1"
        accountKind="PEA"
        initialKind="REVERSE_SPLIT"
        positions={[position]}
        transactionLimitReached={false}
      />,
    );

    fireEvent.click(screen.getByText('Placement le même jour (avancé)'));
    fireEvent.click(
      screen.getByRole('combobox', {
        name: /Position parmi les opérations de cette date/i,
      }),
    );
    expect(
      screen.getByRole('option', {
        name: 'Après les autres opérations du jour',
      }),
    ).toBeVisible();
    expect(
      screen.getByRole('option', {
        name: 'Avant les autres opérations du jour',
      }),
    ).toBeVisible();
  });
});
