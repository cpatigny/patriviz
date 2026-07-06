import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';
import type * as ReactModule from 'react';

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_TRANSACTION_KINDS,
} from '@/lib/constants/portfolio';
import type {
  PortfolioAccountKind,
  PortfolioPositionHoldingSummary,
  PortfolioPositionLatestValuationSummary,
  PortfolioPositionSummary,
  PortfolioTransactionSummary,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';
import type { AccountDetailContent as AccountDetailContentComponent } from './account-detail-content';
import { ACCOUNT_DETAIL_TAB_VALUES } from './account-detail-tab-values';

const captureAnalyticsEventMock = jest.fn();

type MockedDynamicModule = Record<string, ReactModule.ComponentType<unknown>>;

jest.mock('@/lib/analytics/client', () => ({
  ANALYTICS_EVENTS: {
    onboardingCompleted: 'onboarding_completed',
    onboardingStarted: 'onboarding_started',
    onboardingStepCompleted: 'onboarding_step_completed',
  },
  ANALYTICS_ONBOARDING_STEPS: {
    account: 'account',
    import: 'import',
    position: 'position',
    transaction: 'transaction',
    valuation: 'valuation',
  },
  ANALYTICS_SOURCES: {
    onboarding: 'onboarding',
  },
  captureAnalyticsEvent: (...args: unknown[]) =>
    captureAnalyticsEventMock(...args),
}));

jest.mock('next/dynamic', () => ({
  __esModule: true,
  default: (loader: () => unknown) => {
    const loaderSource = loader.toString();

    if (loaderSource.includes('positions-section')) {
      return (jest.requireMock('./positions-section') as MockedDynamicModule)
        .PositionsSection;
    }

    if (loaderSource.includes('transactions-section')) {
      return (jest.requireMock('./transactions-section') as MockedDynamicModule)
        .TransactionsSection;
    }

    return (jest.requireMock('./valuations-section') as MockedDynamicModule)
      .ValuationHistorySection;
  },
}));

jest.mock('./account-detail-tabs', () => {
  const React = jest.requireActual<typeof ReactModule>('react');

  return {
    AccountDetailTabs: ({
      activePanel,
      initialTab,
    }: {
      activePanel: ReactModule.ReactNode;
      initialTab: string;
    }) => {
      const [pending, setPending] = React.useState(false);

      return (
        <section
          data-initial-tab={initialTab}
          data-pending={pending ? 'true' : 'false'}
          data-testid="account-detail-tabs"
        >
          <button type="button" onClick={() => setPending(true)}>
            Marquer en chargement
          </button>
          {activePanel}
        </section>
      );
    },
  };
});
jest.mock('./account-onboarding-card', () => ({
  AccountOnboardingCard: ({
    onPositionCreated,
  }: {
    onPositionCreated?: (position: PortfolioPositionSummary) => void;
  }) => (
    <section data-testid="account-onboarding">
      <button
        type="button"
        onClick={() =>
          onPositionCreated?.(
            createPosition({
              hasHoldingHistory: false,
              hasLinkedHistory: false,
              holdingValue: '0.00000000',
            }),
          )
        }
      >
        Simuler création support
      </button>
    </section>
  ),
}));
jest.mock('./positions-section', () => ({
  PositionsSection: ({
    isAccountOnboarding,
    latestPositionValuations,
    onTransactionCreated,
    positions,
  }: {
    isAccountOnboarding?: boolean;
    latestPositionValuations?: ReadonlyMap<
      string,
      PortfolioPositionLatestValuationSummary
    >;
    onTransactionCreated?: (transaction: PortfolioTransactionSummary) => void;
    positions: PortfolioPositionHoldingSummary[];
  }) => (
    <section>
      <h2>Supports</h2>
      {positions.map((position) => (
        <MockPositionArticle
          key={position.id}
          isAccountOnboarding={isAccountOnboarding === true}
          latestPositionValuations={latestPositionValuations}
          position={position}
        />
      ))}
      <button
        type="button"
        onClick={() =>
          onTransactionCreated?.(
            createTransaction({
              amount: '1000.00',
              kind: PORTFOLIO_TRANSACTION_KINDS.buy,
              quantity: '2.00000000',
            }),
          )
        }
      >
        Simuler achat
      </button>
      <button
        type="button"
        onClick={() =>
          onTransactionCreated?.(
            createTransaction({
              amount: '500.00',
              kind: PORTFOLIO_TRANSACTION_KINDS.sell,
              quantity: '4.00000000',
            }),
          )
        }
      >
        Simuler vente partielle
      </button>
      <button
        type="button"
        onClick={() =>
          onTransactionCreated?.(
            createTransaction({
              amount: '1250.00',
              kind: PORTFOLIO_TRANSACTION_KINDS.sell,
              quantity: '10.00000000',
            }),
          )
        }
      >
        Simuler vente totale
      </button>
      <button
        type="button"
        onClick={() =>
          onTransactionCreated?.(
            createTransaction({
              amount: '750.00',
              kind: PORTFOLIO_TRANSACTION_KINDS.buy,
              quantity: null,
            }),
          )
        }
      >
        Simuler versement support
      </button>
      {POSITION_HOLDING_TRANSACTION_SCENARIOS.map((scenario) => (
        <button
          key={scenario.label}
          type="button"
          onClick={() =>
            onTransactionCreated?.(
              createTransaction({
                amount: scenario.amount,
                kind: scenario.kind,
                quantity: scenario.quantity,
              }),
            )
          }
        >
          {scenario.label}
        </button>
      ))}
      {NON_HOLDING_TRANSACTION_SCENARIOS.map((scenario) => (
        <button
          key={scenario.label}
          type="button"
          onClick={() =>
            onTransactionCreated?.(
              createTransaction({
                amount: scenario.amount,
                kind: scenario.kind,
                portfolioPositionId: scenario.portfolioPositionId,
                quantity: scenario.quantity,
              }),
            )
          }
        >
          {scenario.label}
        </button>
      ))}
    </section>
  ),
}));
jest.mock('./transactions-section', () => ({
  TransactionsSection: ({
    onTransactionDeleted,
    onTransactionUpdated,
  }: {
    onTransactionDeleted?: (transactionId: string) => void;
    onTransactionUpdated?: (transaction: PortfolioTransactionSummary) => void;
  }) => (
    <section>
      <h2>Opérations</h2>
      <button
        type="button"
        onClick={() =>
          onTransactionUpdated?.(
            createTransaction({
              amount: '1500.00',
              kind: PORTFOLIO_TRANSACTION_KINDS.buy,
              quantity: '3.00000000',
            }),
          )
        }
      >
        Simuler edition achat
      </button>
      <button
        type="button"
        onClick={() => onTransactionDeleted?.('transaction-buy')}
      >
        Simuler suppression achat
      </button>
    </section>
  ),
}));
jest.mock('./valuations-section', () => ({
  ValuationHistorySection: ({
    onValuationDeleted,
    valuationSnapshots,
  }: {
    onValuationDeleted?: (snapshotId: string) => void;
    valuationSnapshots: PortfolioValuationSnapshotSummary[];
  }) => (
    <section>
      <h2>Valorisations</h2>
      <p data-testid="valuation-count">{valuationSnapshots.length}</p>
      <button type="button" onClick={() => onValuationDeleted?.('snapshot-1')}>
        Simuler suppression valorisation
      </button>
    </section>
  ),
}));

function MockPositionArticle({
  isAccountOnboarding,
  latestPositionValuations,
  position,
}: {
  isAccountOnboarding: boolean;
  latestPositionValuations:
    | ReadonlyMap<string, PortfolioPositionLatestValuationSummary>
    | undefined;
  position: PortfolioPositionHoldingSummary;
}) {
  return (
    <article>
      <h3>{position.label}</h3>
      <p data-testid={`holding-${position.id}`}>{position.holdingValue}</p>
      <p data-testid={`holding-history-${position.id}`}>
        {position.hasHoldingHistory ? 'true' : 'false'}
      </p>
      <p data-testid={`linked-history-${position.id}`}>
        {position.hasLinkedHistory ? 'true' : 'false'}
      </p>
      <MockSoldWarning position={position} />
      <MockOnboardingHint
        isAccountOnboarding={isAccountOnboarding}
        latestPositionValuations={latestPositionValuations}
        position={position}
      />
      <MockValuationOnlyWarning
        isAccountOnboarding={isAccountOnboarding}
        position={position}
      />
      <MockChronologyWarning
        latestPositionValuations={latestPositionValuations}
        position={position}
      />
    </article>
  );
}

function MockSoldWarning({
  position,
}: {
  position: PortfolioPositionHoldingSummary;
}) {
  if (!position.hasHoldingHistory || Number(position.holdingValue) !== 0) {
    return null;
  }

  return (
    <>
      <p>
        Support soldé. Archivez-le s’il ne doit plus apparaître dans le suivi
        courant.
      </p>
      <p>Supports vendus ou soldés</p>
    </>
  );
}

function MockOnboardingHint({
  isAccountOnboarding,
  latestPositionValuations,
  position,
}: {
  isAccountOnboarding: boolean;
  latestPositionValuations:
    | ReadonlyMap<string, PortfolioPositionLatestValuationSummary>
    | undefined;
  position: PortfolioPositionHoldingSummary;
}) {
  if (
    !isAccountOnboarding ||
    position.hasHoldingHistory ||
    Number(position.holdingValue) !== 0
  ) {
    return null;
  }

  return (
    <p>
      {latestPositionValuations?.has(position.id)
        ? 'Une valorisation est déjà enregistrée. Ajoutez un achat ou une position initiale pour compléter la détention suivie.'
        : 'Ajoutez un achat, une position initiale ou une valorisation pour commencer le suivi de ce support.'}
    </p>
  );
}

function MockValuationOnlyWarning({
  isAccountOnboarding,
  position,
}: {
  isAccountOnboarding: boolean;
  position: PortfolioPositionHoldingSummary;
}) {
  if (
    position.hasHoldingHistory ||
    isAccountOnboarding ||
    !position.hasLinkedHistory ||
    Number(position.holdingValue) !== 0
  ) {
    return null;
  }

  return (
    <p>Ce support a une valorisation, mais aucune détention enregistrée.</p>
  );
}

function MockChronologyWarning({
  latestPositionValuations,
  position,
}: {
  latestPositionValuations:
    | ReadonlyMap<string, PortfolioPositionLatestValuationSummary>
    | undefined;
  position: PortfolioPositionHoldingSummary;
}) {
  if (
    position.hasHoldingHistory !== true ||
    position.valuationBeforeFirstHoldingTransaction !== true ||
    latestPositionValuations?.has(position.id) !== true
  ) {
    return null;
  }

  return (
    <p>
      Une valorisation existe avant le premier achat enregistre pour ce support.
      {" Verifiez les dates ou ajoutez l'achat manquant."}
    </p>
  );
}

const POSITION_HOLDING_TRANSACTION_SCENARIOS = [
  {
    amount: '1000.00',
    expectedHoldingValue: '12.00000000',
    kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
    label: 'Simuler position initiale',
    quantity: '2.00000000',
  },
  {
    amount: '1000.00',
    expectedHoldingValue: '12.00000000',
    kind: PORTFOLIO_TRANSACTION_KINDS.buy,
    label: 'Simuler achat matriciel',
    quantity: '2.00000000',
  },
  {
    amount: '750.00',
    expectedHoldingValue: '11.50000000',
    kind: PORTFOLIO_TRANSACTION_KINDS.arbitrageIn,
    label: 'Simuler arbitrage entrant',
    quantity: '1.50000000',
  },
  {
    amount: '500.00',
    expectedHoldingValue: '8.75000000',
    kind: PORTFOLIO_TRANSACTION_KINDS.sell,
    label: 'Simuler vente matricielle',
    quantity: '1.25000000',
  },
  {
    amount: '600.00',
    expectedHoldingValue: '8.50000000',
    kind: PORTFOLIO_TRANSACTION_KINDS.arbitrageOut,
    label: 'Simuler arbitrage sortant',
    quantity: '1.50000000',
  },
] as const;

const NON_HOLDING_TRANSACTION_SCENARIOS = [
  {
    amount: '120.00',
    kind: PORTFOLIO_TRANSACTION_KINDS.dividend,
    label: 'Simuler dividende',
    portfolioPositionId: 'position-1',
    quantity: null,
  },
  {
    amount: '12.00',
    kind: PORTFOLIO_TRANSACTION_KINDS.fee,
    label: 'Simuler frais',
    portfolioPositionId: 'position-1',
    quantity: null,
  },
  {
    amount: '1000.00',
    kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
    label: 'Simuler versement cash',
    portfolioPositionId: null,
    quantity: null,
  },
  {
    amount: '250.00',
    kind: PORTFOLIO_TRANSACTION_KINDS.cashWithdrawal,
    label: 'Simuler retrait cash',
    portfolioPositionId: null,
    quantity: null,
  },
] as const;

describe('AccountDetailContent', () => {
  beforeEach(() => {
    captureAnalyticsEventMock.mockClear();
  });

  it('renders account management tabs without loading analysis charts', async () => {
    const { AccountDetailContent } = await import('./account-detail-content');

    render(
      <AccountDetailContent
        accountId="account-1"
        accountKind="PEA"
        accountOpenedAt="2026-01-01"
        currency="EUR"
        hasFundingTransaction={false}
        hasAnyTransactions={false}
        hasAnyValuationSnapshots
        initialTab={ACCOUNT_DETAIL_TAB_VALUES.positions}
        latestPositionValuations={[]}
        positionMetrics={[]}
        positions={[
          {
            assetType: 'ETF',
            createdAt: new Date('2026-01-01T00:00:00.000Z'),
            hasHoldingHistory: false,
            hasLinkedHistory: true,
            holdingMetric: 'QUANTITY',
            holdingValue: '0.00000000',
            id: 'position-1',
            isin: null,
            label: 'Amundi MSCI World',
            symbol: 'CW8',
            updatedAt: new Date('2026-01-01T00:00:00.000Z'),
          },
        ]}
        readOnly={false}
        showOnboarding={false}
        transactionKindOptions={[]}
        valuationCoverageByDate={undefined}
        valuationPositionOptions={[]}
      />,
    );

    expect(screen.getByTestId('account-detail-tabs')).toBeVisible();
    expect(
      screen.queryByRole('heading', { name: 'Analyse du compte' }),
    ).not.toBeInTheDocument();
  });

  it('can still show onboarding before tabs for empty accounts', async () => {
    const { AccountDetailContent } = await import('./account-detail-content');

    render(
      <AccountDetailContent
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.brokerage}
        accountOpenedAt="2026-01-01"
        currency="EUR"
        hasFundingTransaction={false}
        hasAnyTransactions={false}
        hasAnyValuationSnapshots={false}
        initialTab={ACCOUNT_DETAIL_TAB_VALUES.positions}
        latestPositionValuations={[]}
        positionMetrics={[]}
        positions={[]}
        readOnly={false}
        showOnboarding
        transactionKindOptions={[]}
        valuationCoverageByDate={undefined}
        valuationPositionOptions={[]}
      />,
    );

    const onboarding = screen.getByTestId('account-onboarding');
    const tabs = screen.getByTestId('account-detail-tabs');

    expect(
      onboarding.compareDocumentPosition(tabs) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(captureAnalyticsEventMock).toHaveBeenCalledWith(
      'onboarding_started',
      {
        account_kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
        source: 'onboarding',
      },
    );
  });

  it('remounts account tabs when browser history changes the selected tab', async () => {
    const { AccountDetailContent } = await import('./account-detail-content');
    const { rerender } = render(
      <AccountDetailContent
        accountId="account-1"
        accountKind="PEA"
        accountOpenedAt="2026-01-01"
        currency="EUR"
        hasFundingTransaction={false}
        hasAnyTransactions={false}
        hasAnyValuationSnapshots
        initialTab={ACCOUNT_DETAIL_TAB_VALUES.positions}
        latestPositionValuations={[]}
        positionMetrics={[]}
        positions={[]}
        readOnly={false}
        showOnboarding={false}
        transactionKindOptions={[]}
        valuationCoverageByDate={undefined}
        valuationPositionOptions={[]}
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Marquer en chargement' }),
    );

    expect(screen.getByTestId('account-detail-tabs')).toHaveAttribute(
      'data-pending',
      'true',
    );

    rerender(
      <AccountDetailContent
        accountId="account-1"
        accountKind="PEA"
        accountOpenedAt="2026-01-01"
        currency="EUR"
        hasFundingTransaction={false}
        hasAnyTransactions={false}
        hasAnyValuationSnapshots
        initialTab={ACCOUNT_DETAIL_TAB_VALUES.valuations}
        latestPositionValuations={[]}
        positionMetrics={[]}
        positions={[]}
        readOnly={false}
        showOnboarding={false}
        transactionKindOptions={[]}
        valuationCoverageByDate={undefined}
        valuationPositionOptions={[]}
      />,
    );

    expect(screen.getByTestId('account-detail-tabs')).toHaveAttribute(
      'data-initial-tab',
      ACCOUNT_DETAIL_TAB_VALUES.valuations,
    );
    expect(screen.getByTestId('account-detail-tabs')).toHaveAttribute(
      'data-pending',
      'false',
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Marquer en chargement' }),
    );

    rerender(
      <AccountDetailContent
        accountId="account-1"
        accountKind="PEA"
        accountOpenedAt="2026-01-01"
        currency="EUR"
        hasFundingTransaction={false}
        hasAnyTransactions={false}
        hasAnyValuationSnapshots
        initialTab={ACCOUNT_DETAIL_TAB_VALUES.positions}
        latestPositionValuations={[]}
        positionMetrics={[]}
        positions={[]}
        readOnly={false}
        showOnboarding={false}
        transactionKindOptions={[]}
        valuationCoverageByDate={undefined}
        valuationPositionOptions={[]}
      />,
    );

    expect(screen.getByTestId('account-detail-tabs')).toHaveAttribute(
      'data-initial-tab',
      ACCOUNT_DETAIL_TAB_VALUES.positions,
    );
    expect(screen.getByTestId('account-detail-tabs')).toHaveAttribute(
      'data-pending',
      'false',
    );
  });

  it('updates a zero quantity holding immediately after adding a buy from the supports tab', async () => {
    await import('./account-detail-content');

    renderAccountDetailContent({
      positions: [
        createPosition({
          hasHoldingHistory: true,
          hasLinkedHistory: true,
          holdingValue: '0.00000000',
        }),
      ],
    });

    fireEvent.click(screen.getByRole('button', { name: 'Simuler achat' }));

    expect(screen.getByTestId('holding-position-1')).toHaveTextContent(
      '2.00000000',
    );
    expect(
      screen.queryByText(
        'Support soldé. Archivez-le s’il ne doit plus apparaître dans le suivi courant.',
      ),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText('Supports vendus ou soldés'),
    ).not.toBeInTheDocument();
  });

  it('adds a buy to a valuation-only zero position without classifying it as sold', async () => {
    await import('./account-detail-content');

    renderAccountDetailContent({
      positions: [
        createPosition({
          hasHoldingHistory: false,
          hasLinkedHistory: true,
          holdingValue: '0.00000000',
        }),
      ],
    });

    fireEvent.click(screen.getByRole('button', { name: 'Simuler achat' }));

    expect(screen.getByTestId('holding-position-1')).toHaveTextContent(
      '2.00000000',
    );
    expect(
      screen.queryByText(
        'Support soldé. Archivez-le s’il ne doit plus apparaître dans le suivi courant.',
      ),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText('Supports vendus ou soldés'),
    ).not.toBeInTheDocument();
  });

  it('reverts a locally created buy holding when the transaction is deleted before a refresh', async () => {
    await import('./account-detail-content');

    const position = createPosition({
      hasHoldingHistory: true,
      hasLinkedHistory: true,
      holdingValue: '0.00000000',
    });
    const view = renderAccountDetailContent({
      positions: [position],
    });

    fireEvent.click(screen.getByRole('button', { name: 'Simuler achat' }));

    expect(screen.getByTestId('holding-position-1')).toHaveTextContent(
      '2.00000000',
    );

    view.rerender(
      createAccountDetailContentElement({
        initialTab: ACCOUNT_DETAIL_TAB_VALUES.transactions,
        positions: [position],
      }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Simuler suppression achat' }),
    );
    view.rerender(
      createAccountDetailContentElement({
        positions: [position],
      }),
    );

    expect(screen.getByTestId('holding-position-1')).toHaveTextContent(
      '0.00000000',
    );
  });

  it('keeps a valuation-only zero position out of sold warnings after deleting a local buy before a refresh', async () => {
    await import('./account-detail-content');

    const position = createPosition({
      hasHoldingHistory: false,
      hasLinkedHistory: true,
      holdingValue: '0.00000000',
    });
    const view = renderAccountDetailContent({
      positions: [position],
    });

    fireEvent.click(screen.getByRole('button', { name: 'Simuler achat' }));

    expect(screen.getByTestId('holding-position-1')).toHaveTextContent(
      '2.00000000',
    );

    view.rerender(
      createAccountDetailContentElement({
        initialTab: ACCOUNT_DETAIL_TAB_VALUES.transactions,
        positions: [position],
      }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Simuler suppression achat' }),
    );
    view.rerender(
      createAccountDetailContentElement({
        positions: [position],
      }),
    );

    expect(screen.getByTestId('holding-position-1')).toHaveTextContent(
      '0.00000000',
    );
    expect(
      screen.queryByText(
        'Support soldé. Archivez-le s’il ne doit plus apparaître dans le suivi courant.',
      ),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/Supports vendus/)).not.toBeInTheDocument();
  });

  it('clears local history flags after deleting the only local buy on a newly created onboarding position', async () => {
    await import('./account-detail-content');

    const view = renderAccountDetailContent({
      isAccountOnboarding: true,
      positions: [],
      showOnboarding: true,
    });

    fireEvent.click(
      screen.getByRole('button', { name: 'Simuler création support' }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Simuler achat' }));

    expect(screen.getByTestId('holding-position-1')).toHaveTextContent(
      '2.00000000',
    );
    expect(screen.getByTestId('holding-history-position-1')).toHaveTextContent(
      'true',
    );
    expect(screen.getByTestId('linked-history-position-1')).toHaveTextContent(
      'true',
    );

    view.rerender(
      createAccountDetailContentElement({
        initialTab: ACCOUNT_DETAIL_TAB_VALUES.transactions,
        isAccountOnboarding: true,
        positions: [],
        showOnboarding: true,
      }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Simuler suppression achat' }),
    );
    view.rerender(
      createAccountDetailContentElement({
        isAccountOnboarding: true,
        positions: [],
        showOnboarding: true,
      }),
    );

    expect(screen.getByTestId('holding-position-1')).toHaveTextContent(
      '0.00000000',
    );
    expect(screen.getByTestId('holding-history-position-1')).toHaveTextContent(
      'false',
    );
    expect(screen.getByTestId('linked-history-position-1')).toHaveTextContent(
      'false',
    );
    expect(
      screen.queryByText(
        'Support soldé. Archivez-le s’il ne doit plus apparaître dans le suivi courant.',
      ),
    ).not.toBeInTheDocument();
  });

  it('restores valuation-only server positions after deleting the only local buy before a refresh', async () => {
    await import('./account-detail-content');

    const position = createPosition({
      hasHoldingHistory: false,
      hasLinkedHistory: true,
      holdingValue: '0.00000000',
    });
    const view = renderAccountDetailContent({
      isAccountOnboarding: true,
      positions: [position],
    });

    fireEvent.click(screen.getByRole('button', { name: 'Simuler achat' }));

    expect(screen.getByTestId('holding-position-1')).toHaveTextContent(
      '2.00000000',
    );
    expect(screen.getByTestId('holding-history-position-1')).toHaveTextContent(
      'true',
    );
    expect(screen.getByTestId('linked-history-position-1')).toHaveTextContent(
      'true',
    );

    view.rerender(
      createAccountDetailContentElement({
        initialTab: ACCOUNT_DETAIL_TAB_VALUES.transactions,
        isAccountOnboarding: true,
        positions: [position],
      }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Simuler suppression achat' }),
    );
    view.rerender(
      createAccountDetailContentElement({
        isAccountOnboarding: true,
        positions: [position],
      }),
    );

    expect(screen.getByTestId('holding-position-1')).toHaveTextContent(
      '0.00000000',
    );
    expect(screen.getByTestId('holding-history-position-1')).toHaveTextContent(
      'false',
    );
    expect(
      screen.queryByText(
        'Support soldé. Archivez-le s’il ne doit plus apparaître dans le suivi courant.',
      ),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/Supports vendus/)).not.toBeInTheDocument();
  });

  it('does not keep a refreshed single buy position sold after deleting that buy before the next refresh', async () => {
    await import('./account-detail-content');

    const buyTransaction = createTransaction({
      amount: '1000.00',
      kind: PORTFOLIO_TRANSACTION_KINDS.buy,
      quantity: '2.00000000',
    });
    const position = createPosition({
      hasHoldingHistory: true,
      hasLinkedHistory: true,
      holdingValue: '2.00000000',
    });
    const latestPositionValuation = createLatestValuation(position.id);
    const view = renderAccountDetailContent({
      isAccountOnboarding: true,
      latestPositionValuations: [latestPositionValuation],
      positions: [position],
      transactionHistory: {
        currentPage: 1,
        filters: createHistoryFilters(),
        pageCount: 1,
        totalCount: 1,
        transactions: [buyTransaction],
      },
    });

    expect(screen.getByTestId('holding-position-1')).toHaveTextContent(
      '2.00000000',
    );

    view.rerender(
      createAccountDetailContentElement({
        initialTab: ACCOUNT_DETAIL_TAB_VALUES.transactions,
        isAccountOnboarding: true,
        latestPositionValuations: [latestPositionValuation],
        positions: [position],
        transactionHistory: {
          currentPage: 1,
          filters: createHistoryFilters(),
          pageCount: 1,
          totalCount: 1,
          transactions: [buyTransaction],
        },
      }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Simuler suppression achat' }),
    );
    view.rerender(
      createAccountDetailContentElement({
        isAccountOnboarding: true,
        latestPositionValuations: [latestPositionValuation],
        positions: [position],
        transactionHistory: {
          currentPage: 1,
          filters: createHistoryFilters(),
          pageCount: 1,
          totalCount: 1,
          transactions: [buyTransaction],
        },
      }),
    );

    expect(screen.getByTestId('holding-position-1')).toHaveTextContent(
      '0.00000000',
    );
    expect(screen.getByTestId('holding-history-position-1')).toHaveTextContent(
      'false',
    );
    expect(
      screen.queryByText(
        'Support soldé. Archivez-le s’il ne doit plus apparaître dans le suivi courant.',
      ),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/Supports vendus/)).not.toBeInTheDocument();
    expect(
      screen.getByText(
        'Une valorisation est déjà enregistrée. Ajoutez un achat ou une position initiale pour compléter la détention suivie.',
      ),
    ).toBeInTheDocument();
  });

  it('reopens local onboarding guidance after deleting the only buy from a valued position that had completed setup', async () => {
    await import('./account-detail-content');

    const buyTransaction = createTransaction({
      amount: '1000.00',
      kind: PORTFOLIO_TRANSACTION_KINDS.buy,
      quantity: '2.00000000',
    });
    const position = createPosition({
      hasHoldingHistory: true,
      hasLinkedHistory: true,
      holdingValue: '2.00000000',
    });
    const latestPositionValuation = createLatestValuation(position.id);
    const transactionHistory = {
      currentPage: 1,
      filters: createHistoryFilters(),
      pageCount: 1,
      totalCount: 1,
      transactions: [buyTransaction],
    };
    const view = renderAccountDetailContent({
      isAccountOnboarding: false,
      latestPositionValuations: [latestPositionValuation],
      positions: [position],
      transactionHistory,
    });

    view.rerender(
      createAccountDetailContentElement({
        initialTab: ACCOUNT_DETAIL_TAB_VALUES.transactions,
        isAccountOnboarding: false,
        latestPositionValuations: [latestPositionValuation],
        positions: [position],
        transactionHistory,
      }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Simuler suppression achat' }),
    );
    view.rerender(
      createAccountDetailContentElement({
        isAccountOnboarding: false,
        latestPositionValuations: [latestPositionValuation],
        positions: [position],
        transactionHistory,
      }),
    );

    expect(screen.getByTestId('holding-position-1')).toHaveTextContent(
      '0.00000000',
    );
    expect(screen.getByTestId('holding-history-position-1')).toHaveTextContent(
      'false',
    );
    expect(
      screen.queryByText(
        'Support soldé. Archivez-le s’il ne doit plus apparaître dans le suivi courant.',
      ),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText(
        'Une valorisation est déjà enregistrée. Ajoutez un achat ou une position initiale pour compléter la détention suivie.',
      ),
    ).toBeInTheDocument();
  });

  it('updates a locally created buy holding when the transaction is edited before a refresh', async () => {
    await import('./account-detail-content');

    const position = createPosition({
      hasHoldingHistory: true,
      hasLinkedHistory: true,
      holdingValue: '0.00000000',
    });
    const view = renderAccountDetailContent({
      positions: [position],
    });

    fireEvent.click(screen.getByRole('button', { name: 'Simuler achat' }));

    expect(screen.getByTestId('holding-position-1')).toHaveTextContent(
      '2.00000000',
    );

    view.rerender(
      createAccountDetailContentElement({
        initialTab: ACCOUNT_DETAIL_TAB_VALUES.transactions,
        positions: [position],
      }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Simuler edition achat' }),
    );
    view.rerender(
      createAccountDetailContentElement({
        positions: [position],
      }),
    );

    expect(screen.getByTestId('holding-position-1')).toHaveTextContent(
      '3.00000000',
    );
  });

  it('reduces a quantity holding immediately after adding a partial sell', async () => {
    await import('./account-detail-content');

    renderAccountDetailContent({
      positions: [createPosition({ holdingValue: '10.00000000' })],
    });

    fireEvent.click(
      screen.getByRole('button', { name: 'Simuler vente partielle' }),
    );

    expect(screen.getByTestId('holding-position-1')).toHaveTextContent(
      '6.00000000',
    );
    expect(
      screen.queryByText(
        'Support soldé. Archivez-le s’il ne doit plus apparaître dans le suivi courant.',
      ),
    ).not.toBeInTheDocument();
  });

  it('marks a quantity holding as sold immediately after adding a full sell', async () => {
    await import('./account-detail-content');

    renderAccountDetailContent({
      positions: [createPosition({ holdingValue: '10.00000000' })],
    });

    fireEvent.click(
      screen.getByRole('button', { name: 'Simuler vente totale' }),
    );

    expect(screen.getByTestId('holding-position-1')).toHaveTextContent(
      '0.00000000',
    );
    expect(
      screen.getByText(
        'Support soldé. Archivez-le s’il ne doit plus apparaître dans le suivi courant.',
      ),
    ).toBeVisible();
  });

  it('updates an amount-based support immediately after adding a buy-like movement', async () => {
    await import('./account-detail-content');

    renderAccountDetailContent({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
      positions: [
        createPosition({
          assetType: 'FUND',
          holdingMetric: 'AMOUNT',
          holdingValue: '0.00',
        }),
      ],
    });

    fireEvent.click(
      screen.getByRole('button', { name: 'Simuler versement support' }),
    );

    expect(screen.getByTestId('holding-position-1')).toHaveTextContent(
      '750.00',
    );
    expect(
      screen.queryByText('Supports vendus ou soldés'),
    ).not.toBeInTheDocument();
  });
  it('hides the chronology warning immediately after deleting the related valuation before a refresh', async () => {
    await import('./account-detail-content');

    const position = createPosition({
      hasHoldingHistory: true,
      hasLinkedHistory: true,
      holdingValue: '2.00000000',
      valuationBeforeFirstHoldingTransaction: true,
    });
    const valuationSnapshot = createValuationSnapshot({
      id: 'snapshot-1',
      portfolioPositionId: position.id,
    });
    const latestPositionValuation = createLatestValuation(position.id);
    const valuationHistory = createValuationHistory([valuationSnapshot]);
    const view = renderAccountDetailContent({
      latestPositionValuations: [latestPositionValuation],
      positions: [position],
      valuationHistory,
    });

    expect(
      screen.getByText(/Une valorisation existe avant le premier achat/),
    ).toBeInTheDocument();

    view.rerender(
      createAccountDetailContentElement({
        initialTab: ACCOUNT_DETAIL_TAB_VALUES.valuations,
        latestPositionValuations: [latestPositionValuation],
        positions: [position],
        valuationHistory,
      }),
    );
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Simuler suppression valorisation',
      }),
    );

    expect(screen.getByTestId('valuation-count')).toHaveTextContent('0');

    view.rerender(
      createAccountDetailContentElement({
        latestPositionValuations: [latestPositionValuation],
        positions: [position],
        valuationHistory,
      }),
    );

    expect(
      screen.queryByText(/Une valorisation existe avant le premier achat/),
    ).not.toBeInTheDocument();
  });

  it.each(POSITION_HOLDING_TRANSACTION_SCENARIOS)(
    'updates a quantity holding immediately after adding a $kind movement',
    async ({ expectedHoldingValue, label }) => {
      await import('./account-detail-content');

      renderAccountDetailContent({
        positions: [createPosition({ holdingValue: '10.00000000' })],
      });

      fireEvent.click(screen.getByRole('button', { name: label }));

      expect(screen.getByTestId('holding-position-1')).toHaveTextContent(
        expectedHoldingValue,
      );
    },
  );

  it.each(NON_HOLDING_TRANSACTION_SCENARIOS)(
    'does not change a quantity holding after adding a non-holding $kind movement',
    async ({ label }) => {
      await import('./account-detail-content');

      renderAccountDetailContent({
        positions: [createPosition({ holdingValue: '10.00000000' })],
      });

      fireEvent.click(screen.getByRole('button', { name: label }));

      expect(screen.getByTestId('holding-position-1')).toHaveTextContent(
        '10.00000000',
      );
    },
  );
});

function renderAccountDetailContent({
  accountKind = PORTFOLIO_ACCOUNT_KINDS.pea,
  initialTab = ACCOUNT_DETAIL_TAB_VALUES.positions,
  isAccountOnboarding = false,
  latestPositionValuations = [],
  positions,
  showOnboarding = false,
  transactionHistory,
  valuationHistory,
}: {
  accountKind?: PortfolioAccountKind;
  initialTab?: (typeof ACCOUNT_DETAIL_TAB_VALUES)[keyof typeof ACCOUNT_DETAIL_TAB_VALUES];
  isAccountOnboarding?: boolean;
  latestPositionValuations?: PortfolioPositionLatestValuationSummary[];
  positions: PortfolioPositionHoldingSummary[];
  showOnboarding?: boolean;
  transactionHistory?: AccountDetailContentPropsForTest['transactionHistory'];
  valuationHistory?: AccountDetailContentPropsForTest['valuationHistory'];
}) {
  return render(
    createAccountDetailContentElement({
      accountKind,
      initialTab,
      isAccountOnboarding,
      latestPositionValuations,
      positions,
      showOnboarding,
      transactionHistory,
      valuationHistory,
    }),
  );
}

function createAccountDetailContentElement({
  accountKind = PORTFOLIO_ACCOUNT_KINDS.pea,
  initialTab = ACCOUNT_DETAIL_TAB_VALUES.positions,
  isAccountOnboarding = false,
  latestPositionValuations = [],
  positions,
  showOnboarding = false,
  transactionHistory,
  valuationHistory,
}: {
  accountKind?: PortfolioAccountKind;
  initialTab?: (typeof ACCOUNT_DETAIL_TAB_VALUES)[keyof typeof ACCOUNT_DETAIL_TAB_VALUES];
  isAccountOnboarding?: boolean;
  latestPositionValuations?: PortfolioPositionLatestValuationSummary[];
  positions: PortfolioPositionHoldingSummary[];
  showOnboarding?: boolean;
  transactionHistory?: AccountDetailContentPropsForTest['transactionHistory'];
  valuationHistory?: AccountDetailContentPropsForTest['valuationHistory'];
}) {
  const { AccountDetailContent } = jest.requireActual<{
    AccountDetailContent: typeof AccountDetailContentComponent;
  }>('./account-detail-content');

  return (
    <AccountDetailContent
      accountId="account-1"
      accountKind={accountKind}
      accountOpenedAt="2026-01-01"
      currency="EUR"
      hasFundingTransaction={false}
      hasAnyTransactions={false}
      hasAnyValuationSnapshots
      initialTab={initialTab}
      isAccountOnboarding={isAccountOnboarding}
      latestPositionValuations={latestPositionValuations}
      positionMetrics={[]}
      positions={positions}
      readOnly={false}
      showOnboarding={showOnboarding}
      transactionKindOptions={[]}
      transactionHistory={transactionHistory}
      valuationCoverageByDate={undefined}
      valuationHistory={valuationHistory}
      valuationPositionOptions={[]}
    />
  );
}

type AccountDetailContentPropsForTest = ReactModule.ComponentProps<
  typeof AccountDetailContentComponent
>;

function createPosition({
  assetType = 'ETF',
  hasHoldingHistory = true,
  hasLinkedHistory = true,
  holdingMetric = 'QUANTITY',
  holdingValue = '10.00000000',
  valuationBeforeFirstHoldingTransaction = false,
}: Partial<PortfolioPositionHoldingSummary> = {}): PortfolioPositionHoldingSummary {
  return {
    assetType,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    hasHoldingHistory,
    hasLinkedHistory,
    holdingMetric,
    holdingValue,
    id: 'position-1',
    isin: null,
    isArchived: false,
    label: 'Amundi MSCI World',
    symbol: 'CW8',
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    valuationBeforeFirstHoldingTransaction,
  };
}

function createTransaction({
  amount,
  kind,
  portfolioPositionId = 'position-1',
  quantity,
}: {
  amount: string;
  kind: PortfolioTransactionSummary['kind'];
  portfolioPositionId?: string | null;
  quantity: string | null;
}): PortfolioTransactionSummary {
  return {
    amount,
    assetIsin: null,
    assetLabel: 'Amundi MSCI World',
    assetSymbol: 'CW8',
    assetType: 'ETF',
    createdAt: new Date('2026-01-02T00:00:00.000Z'),
    currency: 'EUR',
    description: null,
    executedAt: new Date('2026-01-02T00:00:00.000Z'),
    feeAmount: null,
    id: `transaction-${kind.toLowerCase()}`,
    kind,
    portfolioPositionId,
    quantity,
    transactionGroupId: null,
    unitPrice: quantity ? '500.00' : null,
    updatedAt: new Date('2026-01-02T00:00:00.000Z'),
  };
}

function createLatestValuation(
  portfolioPositionId: string,
): PortfolioPositionLatestValuationSummary {
  const valuedAt = new Date('2026-01-03T00:00:00.000Z');

  return {
    portfolioPositionId,
    value: '1000.00',
    valuedAt,
  };
}

function createValuationSnapshot({
  id = 'snapshot-1',
  portfolioPositionId = 'position-1',
}: {
  id?: string;
  portfolioPositionId?: string;
} = {}): PortfolioValuationSnapshotSummary {
  const valuedAt = new Date('2026-01-03T00:00:00.000Z');

  return {
    createdAt: valuedAt,
    id,
    portfolioPositionId,
    positionAssetType: 'ETF',
    positionLabel: 'Amundi MSCI World',
    positionSymbol: 'CW8',
    source: 'MANUAL',
    updatedAt: valuedAt,
    value: '1000.00',
    valuedAt,
  };
}

function createValuationHistory(
  valuationSnapshots: PortfolioValuationSnapshotSummary[],
): NonNullable<AccountDetailContentPropsForTest['valuationHistory']> {
  return {
    currentPage: 1,
    filters: createHistoryFilters(),
    pageCount: 1,
    totalCount: valuationSnapshots.length,
    valuationSnapshots,
  };
}

function createHistoryFilters() {
  return {
    endDate: '',
    optionValue: '',
    query: '',
    startDate: '',
  };
}
