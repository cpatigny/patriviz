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
    fireEvent.change(screen.getByLabelText('Nouvelles parts reçues'), {
      target: { value: '3' },
    });
    fireEvent.change(screen.getByLabelText('Anciennes parts échangées'), {
      target: { value: '2' },
    });
    expect(screen.getByText('15')).toBeVisible();
    expect(
      screen.getByLabelText('Quantité finale selon le courtier (facultatif)'),
    ).toHaveValue('');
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

    expect(
      screen.getByLabelText('Quantité finale selon le courtier (facultatif)'),
    ).toHaveValue('19.50000000');
    expect(screen.getByText('20')).toBeVisible();
  });
});
