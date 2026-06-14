import { describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
import type { PortfolioPositionHoldingSummary } from '@/lib/types/portfolio';

jest.mock('./add-portfolio-position-dialog', () => ({
  AddPortfolioPositionDialog: () => <button>Ajouter un support</button>,
}));

jest.mock('./add-portfolio-transaction-dialog', () => ({
  AddPortfolioTransactionDialog: ({
    triggerLabel,
  }: {
    triggerLabel: string;
  }) => <button>{triggerLabel}</button>,
}));

jest.mock('./add-portfolio-valuation-dialog', () => ({
  AddPortfolioValuationDialog: ({ triggerLabel }: { triggerLabel: string }) => (
    <button>{triggerLabel}</button>
  ),
}));

jest.mock('./portfolio-import-dialog', () => ({
  PortfolioImportDialog: ({ triggerLabel }: { triggerLabel: string }) => (
    <button>{triggerLabel}</button>
  ),
}));

describe('AccountOnboardingCard', () => {
  it('guides a new investment account toward its first position', async () => {
    const { AccountOnboardingCard } = await import('./account-onboarding-card');

    render(
      <AccountOnboardingCard
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        hasAnyValuationSnapshots={false}
        positions={[]}
        readOnly={false}
      />,
    );

    expect(screen.getByText('Ajouter la première ligne')).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Ajouter un support' }),
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Importer des supports' }),
    ).toBeVisible();
  });

  it('guides accounts with positions toward their first operation and allows valuation-only setup', async () => {
    const { AccountOnboardingCard } = await import('./account-onboarding-card');

    render(
      <AccountOnboardingCard
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        hasAnyValuationSnapshots={false}
        positions={[createPosition()]}
        readOnly={false}
      />,
    );

    expect(screen.getByText('Ajouter la détention initiale')).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Ajouter un achat' }),
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Importer un CSV' }),
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Valoriser seulement' }),
    ).toBeVisible();
    expect(
      screen.getByText(/Ajoutez votre achat initial, ou valorisez seulement/u),
    ).toBeVisible();
  });

  it('keeps guiding valuation-only accounts toward their first operation', async () => {
    const { AccountOnboardingCard } = await import('./account-onboarding-card');

    render(
      <AccountOnboardingCard
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        hasAnyValuationSnapshots
        positions={[createPosition()]}
        readOnly={false}
      />,
    );

    expect(screen.getByText('Ajouter la détention initiale')).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Ajouter un achat' }),
    ).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'Valoriser seulement' }),
    ).not.toBeInTheDocument();
  });

  it('hides once the account has valuation and holding history', async () => {
    const { AccountOnboardingCard } = await import('./account-onboarding-card');

    const { container } = render(
      <AccountOnboardingCard
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        hasAnyValuationSnapshots
        positions={[createPosition({ hasHoldingHistory: true })]}
        readOnly={false}
      />,
    );

    expect(container).toBeEmptyDOMElement();
  });
});

function createPosition(
  overrides: Partial<PortfolioPositionHoldingSummary> = {},
): PortfolioPositionHoldingSummary {
  return {
    assetType: 'ETF',
    bondCouponRate: null,
    bondIssuer: null,
    bondMaturityDate: null,
    bondNominalValue: null,
    createdAt: new Date('2026-05-01T00:00:00.000Z'),
    cryptoCustody: null,
    cryptoNetwork: null,
    fundProvider: null,
    fundShareClass: null,
    hasHoldingHistory: false,
    hasLinkedHistory: false,
    holdingMetric: 'QUANTITY',
    holdingValue: '0.00000000',
    id: 'position-1',
    isin: null,
    isArchived: false,
    label: 'ETF World',
    scpiSharePrice: null,
    scpiWithdrawalPrice: null,
    symbol: null,
    updatedAt: new Date('2026-05-01T00:00:00.000Z'),
    ...overrides,
  };
}
