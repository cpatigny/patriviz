import { describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_TRANSACTION_KINDS,
} from '@/lib/constants/portfolio';
import type { PortfolioPositionHoldingSummary } from '@/lib/types/portfolio';

const addPortfolioTransactionFormMock = jest.fn(
  ({ initialValues }: { initialValues: Record<string, string> }) => (
    <dl>
      <dt>Montant initial</dt>
      <dd>{initialValues.amount}</dd>
      <dt>Description initiale</dt>
      <dd>{initialValues.description}</dd>
      <dt>Date initiale</dt>
      <dd>{initialValues.executedAt}</dd>
    </dl>
  ),
);

jest.mock('./add-portfolio-transaction-form', () => ({
  AddPortfolioTransactionForm: (props: {
    initialValues: Record<string, string>;
  }) => addPortfolioTransactionFormMock(props),
}));

jest.mock('next/navigation', () => ({
  useRouter: () => ({
    refresh: jest.fn(),
  }),
}));

jest.mock('../_actions/transaction-actions', () => ({
  createPortfolioTransactionAction: jest.fn(),
}));

describe('AddPortfolioTransactionDialog', () => {
  it('passes optional initial transaction values to the form', async () => {
    const { AddPortfolioTransactionDialog } =
      await import('./add-portfolio-transaction-dialog');

    render(
      <AddPortfolioTransactionDialog
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.termDeposit}
        hideTrigger
        initialAmount="10000.00"
        initialDescription="Capital placé à l’ouverture"
        initialExecutedAt="2026-01-15"
        initialKind={PORTFOLIO_TRANSACTION_KINDS.positionOpening}
        initialPositionId="position-1"
        onOpenChange={jest.fn()}
        open
        positions={[createPosition()]}
      />,
    );

    expect(screen.getByText('10000.00')).toBeVisible();
    expect(screen.getByText('Capital placé à l’ouverture')).toBeVisible();
    expect(screen.getByText('2026-01-15')).toBeVisible();
  });
});

function createPosition(): PortfolioPositionHoldingSummary {
  return {
    assetType: 'CASH',
    bondCouponRate: null,
    bondIssuer: null,
    bondMaturityDate: null,
    bondNominalValue: null,
    createdAt: new Date('2026-01-15T00:00:00.000Z'),
    cryptoCustody: null,
    cryptoNetwork: null,
    fundProvider: null,
    fundShareClass: null,
    hasHoldingHistory: false,
    hasLinkedHistory: false,
    holdingMetric: 'AMOUNT',
    holdingValue: '0.00',
    id: 'position-1',
    isin: null,
    isArchived: false,
    label: 'Solde',
    scpiSharePrice: null,
    scpiWithdrawalPrice: null,
    symbol: null,
    updatedAt: new Date('2026-01-15T00:00:00.000Z'),
  };
}
