import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type * as ReactModule from 'react';

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_TRANSACTION_KINDS,
  PORTFOLIO_VALUATION_SOURCES,
} from '@/lib/constants/portfolio';
import type {
  PortfolioPositionHoldingSummary,
  PortfolioTransactionSummary,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';

const refreshMock = jest.fn();
const useActionStateMock = jest.fn();

jest.mock('react', () => {
  const actual = jest.requireActual<typeof ReactModule>('react');

  return {
    ...actual,
    useActionState: (...args: unknown[]) => useActionStateMock(...args),
  };
});

jest.mock('next/navigation', () => ({
  useRouter: () => ({
    refresh: refreshMock,
  }),
}));

jest.mock('@/lib/hooks/use-action-state-feedback', () => {
  const React = jest.requireActual<typeof ReactModule>('react');

  return {
    useActionStateFeedback: (
      state: { message?: string | null; status: string },
      options: { onSuccess: () => void },
    ) => {
      const lastHandledStateRef = React.useRef<typeof state | null>(null);

      React.useEffect(() => {
        if (lastHandledStateRef.current === state) {
          return;
        }

        if (state.status === 'success') {
          lastHandledStateRef.current = state;
          options.onSuccess();
        }
      }, [state, options]);
    },
  };
});

jest.mock('../_actions/actions', () => ({
  deletePortfolioPositionAction: jest.fn(),
  updatePortfolioPositionAction: jest.fn(),
}));

jest.mock('../_actions/transaction-actions', () => ({
  deletePortfolioTransactionAction: jest.fn(),
  updatePortfolioTransactionAction: jest.fn(),
}));

jest.mock('../_actions/corporate-action-actions', () => ({
  createPortfolioCorporateActionAction: jest.fn(),
  deletePortfolioCorporateActionAction: jest.fn(),
  updatePortfolioCorporateActionAction: jest.fn(),
}));

jest.mock('../_actions/valuation-actions', () => ({
  deletePortfolioValuationSnapshotAction: jest.fn(),
  updatePortfolioValuationSnapshotAction: jest.fn(),
}));

jest.mock('./add-portfolio-position-form', () => ({
  AddPortfolioPositionForm: ({
    onSuccess,
  }: {
    onSuccess: (state: {
      position: PortfolioPositionHoldingSummary;
      status: 'success';
    }) => void;
  }) => (
    <button
      type="button"
      onClick={() =>
        onSuccess({
          position: createPosition({ label: 'Bitcoin cold wallet' }),
          status: 'success',
        })
      }
    >
      Confirmer la modification du support
    </button>
  ),
}));

jest.mock('./add-portfolio-transaction-form', () => ({
  AddPortfolioTransactionForm: ({
    onSuccess,
  }: {
    onSuccess: (state: {
      status: 'success';
      transaction: PortfolioTransactionSummary;
    }) => void;
  }) => (
    <button
      type="button"
      onClick={() =>
        onSuccess({
          status: 'success',
          transaction: createTransaction({ amount: '125.00' }),
        })
      }
    >
      {"Confirmer la modification de l'operation"}
    </button>
  ),
}));

jest.mock('./add-portfolio-valuation-form', () => ({
  AddPortfolioValuationForm: ({
    onSuccess,
  }: {
    onSuccess: (
      state: {
        snapshots: PortfolioValuationSnapshotSummary[];
        status: 'success';
      },
      timing: ReturnType<typeof createValuationTimingControls>,
    ) => void;
  }) => (
    <button
      type="button"
      onClick={() =>
        onSuccess(
          {
            snapshots: [createValuationSnapshot({ value: '950.00' })],
            status: 'success',
          },
          createValuationTimingControls(),
        )
      }
    >
      Confirmer l&apos;ajout de la valorisation
    </button>
  ),
}));

jest.mock('./edit-portfolio-valuation-form', () => ({
  EditPortfolioValuationForm: ({
    onSuccess,
  }: {
    onSuccess: (
      state: {
        deletedSnapshotIds: string[];
        snapshot: PortfolioValuationSnapshotSummary;
        status: 'success';
      },
      timing: ReturnType<typeof createValuationTimingControls>,
    ) => void;
  }) => (
    <button
      type="button"
      onClick={() =>
        onSuccess(
          {
            deletedSnapshotIds: [],
            snapshot: createValuationSnapshot({ value: '750.00' }),
            status: 'success',
          },
          createValuationTimingControls(),
        )
      }
    >
      Confirmer la modification de la valorisation
    </button>
  ),
}));

describe('account detail mutation refreshes', () => {
  beforeEach(() => {
    refreshMock.mockReset();
    useActionStateMock.mockReset();
    useActionStateMock.mockReturnValue([
      { message: null, status: 'idle' },
      jest.fn(),
      false,
    ]);
  });

  it('refreshes the route after editing a support with a local optimistic callback', async () => {
    const { EditPortfolioPositionDialog } =
      await import('./edit-portfolio-position-dialog');
    const onPositionUpdated = jest.fn();

    render(
      <EditPortfolioPositionDialog
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.crypto}
        hideTrigger
        onOpenChange={jest.fn()}
        onPositionUpdated={onPositionUpdated}
        open
        position={createPosition()}
      />,
    );

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Confirmer la modification du support',
      }),
    );

    expect(onPositionUpdated).toHaveBeenCalledWith(
      expect.objectContaining({ label: 'Bitcoin cold wallet' }),
    );
    expect(refreshMock).toHaveBeenCalledTimes(1);
  });

  it('refreshes the route after deleting a support with a local optimistic callback', async () => {
    useActionStateMock.mockReturnValue([
      {
        deletedPositionId: 'position-1',
        message: null,
        status: 'success',
      },
      jest.fn(),
      false,
    ]);
    const { DeletePortfolioPositionButton } =
      await import('./delete-portfolio-position-button');
    const onPositionDeleted = jest.fn();

    render(
      <DeletePortfolioPositionButton
        accountId="account-1"
        hideTrigger
        onOpenChange={jest.fn()}
        onPositionDeleted={onPositionDeleted}
        open
        positionId="position-1"
        positionLabel="Bitcoin"
      />,
    );

    await waitFor(() => expect(refreshMock).toHaveBeenCalled());
    expect(onPositionDeleted).toHaveBeenCalledWith('position-1');
  });

  it('refreshes the route after creating an operation with a local optimistic callback', async () => {
    const { AddPortfolioTransactionDialog } =
      await import('./add-portfolio-transaction-dialog');
    const onTransactionCreated = jest.fn();

    render(
      <AddPortfolioTransactionDialog
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.crypto}
        hideTrigger
        onOpenChange={jest.fn()}
        onTransactionCreated={onTransactionCreated}
        open
        positions={[createPosition()]}
      />,
    );

    fireEvent.click(
      await screen.findByRole('button', {
        name: "Confirmer la modification de l'operation",
      }),
    );

    expect(onTransactionCreated).toHaveBeenCalledWith(
      expect.objectContaining({ amount: '125.00' }),
    );
    expect(refreshMock).toHaveBeenCalledTimes(1);
  });

  it('refreshes the route after editing an operation with a local optimistic callback', async () => {
    const { EditPortfolioTransactionDialog } =
      await import('./edit-portfolio-transaction-dialog');
    const onTransactionUpdated = jest.fn();

    render(
      <EditPortfolioTransactionDialog
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.crypto}
        hideTrigger
        onOpenChange={jest.fn()}
        onTransactionUpdated={onTransactionUpdated}
        open
        positions={[createPosition()]}
        transaction={createTransaction()}
      />,
    );

    fireEvent.click(
      await screen.findByRole('button', {
        name: "Confirmer la modification de l'operation",
      }),
    );

    expect(onTransactionUpdated).toHaveBeenCalledWith(
      expect.objectContaining({ amount: '125.00' }),
    );
    expect(refreshMock).toHaveBeenCalledTimes(1);
  });

  it('refreshes the route after deleting an operation with a local optimistic callback', async () => {
    useActionStateMock.mockReturnValue([
      {
        deletedTransactionId: 'transaction-1',
        message: null,
        status: 'success',
      },
      jest.fn(),
      false,
    ]);
    const { DeletePortfolioTransactionButton } =
      await import('./delete-portfolio-transaction-button');
    const onTransactionDeleted = jest.fn();

    render(
      <DeletePortfolioTransactionButton
        accountId="account-1"
        hideTrigger
        onOpenChange={jest.fn()}
        onTransactionDeleted={onTransactionDeleted}
        open
        transactionId="transaction-1"
        transactionLabel="Achat Bitcoin"
      />,
    );

    await waitFor(() => expect(refreshMock).toHaveBeenCalled());
    expect(onTransactionDeleted).toHaveBeenCalledWith('transaction-1');
  });

  it('refreshes the route after editing a valuation with a local optimistic callback', async () => {
    const { EditPortfolioValuationDialog } =
      await import('./edit-portfolio-valuation-dialog');
    const onValuationUpdated = jest.fn();

    render(
      <EditPortfolioValuationDialog
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.crypto}
        hideTrigger
        onOpenChange={jest.fn()}
        onValuationUpdated={onValuationUpdated}
        open
        snapshot={createValuationSnapshot()}
      />,
    );

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Confirmer la modification de la valorisation',
      }),
    );

    expect(onValuationUpdated).toHaveBeenCalledWith(
      expect.objectContaining({ value: '750.00' }),
      [],
    );
    expect(refreshMock).toHaveBeenCalledTimes(1);
  });

  it('refreshes the route after deleting a valuation with a local optimistic callback', async () => {
    useActionStateMock.mockReturnValue([
      {
        deletedSnapshotId: 'snapshot-1',
        message: null,
        status: 'success',
      },
      jest.fn(),
      false,
    ]);
    const { DeletePortfolioValuationButton } =
      await import('./delete-portfolio-valuation-button');
    const onValuationDeleted = jest.fn();
    const onOpenChange = jest.fn();

    render(
      <DeletePortfolioValuationButton
        accountId="account-1"
        hideTrigger
        onOpenChange={onOpenChange}
        onValuationDeleted={onValuationDeleted}
        open
        snapshotId="snapshot-1"
        snapshotLabel="Bitcoin"
      />,
    );

    await waitFor(() => expect(refreshMock).toHaveBeenCalledTimes(1));
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(onValuationDeleted).toHaveBeenCalledWith('snapshot-1');
  });

  it('refreshes the route after creating valuations with a local optimistic callback', async () => {
    const { AddPortfolioValuationDialog } =
      await import('./add-portfolio-valuation-dialog');
    const onValuationsCreated = jest.fn();

    render(
      <AddPortfolioValuationDialog
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.crypto}
        onValuationsCreated={onValuationsCreated}
        positions={[createPosition()]}
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Ajouter des valorisations' }),
    );
    fireEvent.click(
      await screen.findByRole('button', {
        name: "Confirmer l'ajout de la valorisation",
      }),
    );

    expect(onValuationsCreated).toHaveBeenCalledWith([
      expect.objectContaining({ value: '950.00' }),
    ]);
    expect(refreshMock).toHaveBeenCalledTimes(1);
  });

  it('refreshes the route after creating an arbitrage with a local optimistic callback', async () => {
    useActionStateMock.mockReturnValue([
      {
        message: null,
        status: 'success',
        transactions: [
          createTransaction({
            amount: '75.00',
            id: 'transaction-arbitrage-out',
            kind: PORTFOLIO_TRANSACTION_KINDS.arbitrageOut,
          }),
          createTransaction({
            amount: '75.00',
            id: 'transaction-arbitrage-in',
            kind: PORTFOLIO_TRANSACTION_KINDS.arbitrageIn,
          }),
        ],
      },
      jest.fn(),
      false,
    ]);
    const { AddPortfolioArbitrageDialog } =
      await import('./add-portfolio-arbitrage-dialog');
    const onTransactionsCreated = jest.fn();

    render(
      <AddPortfolioArbitrageDialog
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.lifeInsurance}
        onTransactionsCreated={onTransactionsCreated}
        positions={[
          createPosition({
            assetType: 'FUND',
            id: 'position-source',
            label: 'Fonds euros',
          }),
          createPosition({
            assetType: 'OPCVM',
            id: 'position-target',
            label: 'OPCVM Monde',
          }),
        ]}
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Ajouter un arbitrage' }),
    );

    await waitFor(() => expect(refreshMock).toHaveBeenCalled());
    expect(onTransactionsCreated).toHaveBeenCalledWith([
      expect.objectContaining({ id: 'transaction-arbitrage-out' }),
      expect.objectContaining({ id: 'transaction-arbitrage-in' }),
    ]);
  });
});

function createPosition({
  assetType = 'CRYPTO',
  id = 'position-1',
  label = 'Bitcoin',
}: {
  assetType?: PortfolioPositionHoldingSummary['assetType'];
  id?: string;
  label?: string;
} = {}): PortfolioPositionHoldingSummary {
  return {
    assetType,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    hasHoldingHistory: true,
    hasLinkedHistory: false,
    holdingMetric: 'QUANTITY',
    holdingValue: '1.00000000',
    id,
    isin: null,
    isArchived: false,
    label,
    symbol: 'BTC',
    updatedAt: new Date('2026-01-02T00:00:00.000Z'),
  };
}

function createTransaction({
  amount = '100.00',
  id = 'transaction-1',
  kind = PORTFOLIO_TRANSACTION_KINDS.buy,
}: {
  amount?: string;
  id?: string;
  kind?: PortfolioTransactionSummary['kind'];
} = {}): PortfolioTransactionSummary {
  return {
    amount,
    assetIsin: null,
    assetLabel: 'Bitcoin',
    assetSymbol: 'BTC',
    assetType: 'CRYPTO',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    currency: 'EUR',
    description: null,
    executedAt: new Date('2026-01-03T00:00:00.000Z'),
    feeAmount: null,
    id,
    kind,
    portfolioPositionId: 'position-1',
    quantity: '1.00000000',
    transactionGroupId: null,
    unitPrice: amount,
    updatedAt: new Date('2026-01-04T00:00:00.000Z'),
  };
}

function createValuationSnapshot({
  value = '500.00',
}: {
  value?: string;
} = {}): PortfolioValuationSnapshotSummary {
  return {
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    id: 'snapshot-1',
    portfolioPositionId: 'position-1',
    positionAssetType: 'CRYPTO',
    positionLabel: 'Bitcoin',
    positionSymbol: 'BTC',
    source: PORTFOLIO_VALUATION_SOURCES.manual,
    updatedAt: new Date('2026-01-05T00:00:00.000Z'),
    valuedAt: new Date('2026-01-05T00:00:00.000Z'),
    value,
  };
}

function createValuationTimingControls() {
  return {
    markCloseRequested: jest.fn(),
    markOnSuccess: jest.fn(),
    markOptimisticEnd: jest.fn(),
    markOptimisticStart: jest.fn(),
    markRefreshStarted: jest.fn(),
    markSubmit: jest.fn(),
  };
}
