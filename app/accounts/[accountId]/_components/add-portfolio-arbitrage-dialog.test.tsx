import { describe, expect, it, jest } from '@jest/globals';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_TRANSACTION_KINDS,
} from '@/lib/constants/portfolio';
import type {
  PortfolioPositionHoldingSummary,
  PortfolioTransactionSummary,
} from '@/lib/types/portfolio';

import type { PortfolioTransactionFormState } from './portfolio-transaction-form-state';

const refreshMock = jest.fn();
const createPortfolioArbitrageActionMock =
  jest.fn<
    (
      previousState: PortfolioTransactionFormState,
      formData: FormData,
    ) => Promise<PortfolioTransactionFormState>
  >();

jest.mock('next/navigation', () => ({
  useRouter: () => ({
    refresh: refreshMock,
  }),
}));

jest.mock('../_actions/transaction-actions', () => ({
  createPortfolioArbitrageAction: createPortfolioArbitrageActionMock,
}));

jest.mock('./portfolio-position-combobox-field', () => ({
  PortfolioPositionComboboxField: ({
    ariaLabel,
    disabled,
    label,
    name = 'positionId',
    positions,
    required,
    selectedPositionId,
    onValueChange,
  }: {
    ariaLabel: string;
    disabled?: boolean;
    label: string;
    name?: string;
    positions: PortfolioPositionHoldingSummary[];
    required?: boolean;
    selectedPositionId: string;
    onValueChange: (positionId: string) => void;
  }) => (
    <label>
      {label}
      <select
        aria-label={ariaLabel}
        disabled={disabled}
        name={name}
        required={required}
        value={selectedPositionId}
        onChange={(event) => onValueChange(event.target.value)}
      >
        <option value="">Choisir un support</option>
        {positions.map((position) => (
          <option key={position.id} value={position.id}>
            {position.label}
          </option>
        ))}
      </select>
    </label>
  ),
}));

describe('AddPortfolioArbitrageDialog', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    createPortfolioArbitrageActionMock.mockResolvedValue({
      amountError: null,
      focusField: null,
      message: 'Arbitrage enregistré.',
      status: 'success',
      transactions: [
        createTransaction({
          id: 'transaction-arbitrage-out',
          kind: PORTFOLIO_TRANSACTION_KINDS.arbitrageOut,
          portfolioPositionId: 'source-position',
        }),
        createTransaction({
          id: 'transaction-arbitrage-in',
          kind: PORTFOLIO_TRANSACTION_KINDS.arbitrageIn,
          portfolioPositionId: 'target-position',
        }),
      ],
    });
  });

  it('resets filled fields after a successful arbitrage submission', async () => {
    const { AddPortfolioArbitrageDialog } =
      await import('./add-portfolio-arbitrage-dialog');

    render(
      <AddPortfolioArbitrageDialog
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.lifeInsurance}
        positions={positionsFixture}
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Ajouter un arbitrage' }),
    );
    let dialog = screen.getByRole('dialog', { name: 'Ajouter un arbitrage' });

    fillArbitrageForm(dialog);
    await waitFor(() => {
      expect(within(dialog).getByLabelText('Support source')).toHaveValue(
        'source-position',
      );
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Ajouter' }));

    await waitFor(() => {
      expect(createPortfolioArbitrageActionMock).toHaveBeenCalledTimes(1);
    });
    await waitFor(() => {
      expect(refreshMock).toHaveBeenCalledTimes(1);
    });

    fireEvent.click(
      screen.getByRole('button', { name: 'Ajouter un arbitrage' }),
    );
    dialog = screen.getByRole('dialog', { name: 'Ajouter un arbitrage' });

    expect(within(dialog).getByLabelText('Support source')).toHaveValue('');
    expect(within(dialog).getByLabelText('Support cible')).toHaveValue('');
    expect(
      within(dialog).getByRole('spinbutton', { name: /Montant arbitré/ }),
    ).toHaveValue(null);
    expect(
      within(dialog).getByRole('spinbutton', { name: 'Frais' }),
    ).toHaveValue(null);
    expect(within(dialog).getByLabelText('Note')).toHaveValue('');
  });

  it('keeps filled fields after an arbitrage submission error', async () => {
    createPortfolioArbitrageActionMock.mockResolvedValueOnce({
      amountError: null,
      focusField: 'amount',
      message: 'Le montant est requis.',
      status: 'error',
    });
    const { AddPortfolioArbitrageDialog } =
      await import('./add-portfolio-arbitrage-dialog');

    render(
      <AddPortfolioArbitrageDialog
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.lifeInsurance}
        positions={positionsFixture}
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Ajouter un arbitrage' }),
    );
    const dialog = screen.getByRole('dialog', { name: 'Ajouter un arbitrage' });

    fillArbitrageForm(dialog);
    await waitFor(() => {
      expect(within(dialog).getByLabelText('Support source')).toHaveValue(
        'source-position',
      );
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Ajouter' }));

    await waitFor(() => {
      expect(createPortfolioArbitrageActionMock).toHaveBeenCalledTimes(1);
    });
    expect(
      createPortfolioArbitrageActionMock.mock.calls[0]?.[1].get(
        'sourcePositionId',
      ),
    ).toBe('source-position');
    await within(dialog).findByText('Le montant est requis.');

    await waitFor(() => {
      expect(within(dialog).getByLabelText('Support source')).toHaveValue(
        'source-position',
      );
    });
    expect(within(dialog).getByLabelText('Support cible')).toHaveValue(
      'target-position',
    );
    expect(
      within(dialog).getByRole('spinbutton', { name: /Montant arbitré/ }),
    ).toHaveValue(300);
    expect(
      within(dialog).getByRole('spinbutton', { name: 'Frais' }),
    ).toHaveValue(5);
    expect(within(dialog).getByLabelText('Note')).toHaveValue(
      'Réallocation test',
    );
  });
});

function fillArbitrageForm(dialog: HTMLElement) {
  fireEvent.change(within(dialog).getByLabelText('Support source'), {
    target: { value: 'source-position' },
  });
  fireEvent.change(within(dialog).getByLabelText('Support cible'), {
    target: { value: 'target-position' },
  });
  fireEvent.change(
    within(dialog).getByRole('spinbutton', { name: /Montant arbitré/ }),
    {
      target: { value: '300' },
    },
  );
  fireEvent.change(within(dialog).getByRole('spinbutton', { name: 'Frais' }), {
    target: { value: '5' },
  });
  fireEvent.change(within(dialog).getByLabelText('Note'), {
    target: { value: 'Réallocation test' },
  });
}

const positionsFixture: PortfolioPositionHoldingSummary[] = [
  createPosition({
    id: 'source-position',
    label: 'Fonds euros',
  }),
  createPosition({
    id: 'target-position',
    label: 'OPCVM Monde',
  }),
];

function createPosition({
  id,
  label,
}: {
  id: string;
  label: string;
}): PortfolioPositionHoldingSummary {
  const now = new Date('2026-01-01T00:00:00.000Z');

  return {
    assetType: 'FUND',
    createdAt: now,
    hasHoldingHistory: true,
    hasLinkedHistory: true,
    holdingMetric: 'AMOUNT',
    holdingValue: '1500.00',
    id,
    isin: null,
    isArchived: false,
    label,
    symbol: null,
    updatedAt: now,
  };
}

function createTransaction({
  id,
  kind,
  portfolioPositionId,
}: {
  id: string;
  kind: PortfolioTransactionSummary['kind'];
  portfolioPositionId: string;
}): PortfolioTransactionSummary {
  const now = new Date('2026-01-02T00:00:00.000Z');

  return {
    amount: '300.00',
    assetIsin: null,
    assetLabel: 'Support',
    assetSymbol: null,
    assetType: 'FUND',
    createdAt: now,
    currency: 'EUR',
    description: null,
    executedAt: now,
    feeAmount: null,
    id,
    kind,
    portfolioPositionId,
    quantity: null,
    transactionGroupId: null,
    unitPrice: null,
    updatedAt: now,
  };
}
