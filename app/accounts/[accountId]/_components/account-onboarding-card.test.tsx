import { describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
import type { PortfolioPositionHoldingSummary } from '@/lib/types/portfolio';

jest.mock('./add-portfolio-position-dialog', () => ({
  AddPortfolioPositionDialog: () => <button>Ajouter une position</button>,
}));

jest.mock('./add-portfolio-valuation-dialog', () => ({
  AddPortfolioValuationDialog: ({ triggerLabel }: { triggerLabel: string }) => (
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
      screen.getByRole('button', { name: 'Ajouter une position' }),
    ).toBeVisible();
  });

  it('guides accounts with positions toward their first valuation', async () => {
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

    expect(screen.getByText('Valoriser le compte')).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Ajouter une valorisation' }),
    ).toBeVisible();
  });

  it('hides once the account has valuation history', async () => {
    const { AccountOnboardingCard } = await import('./account-onboarding-card');

    const { container } = render(
      <AccountOnboardingCard
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        hasAnyValuationSnapshots
        positions={[createPosition()]}
        readOnly={false}
      />,
    );

    expect(container).toBeEmptyDOMElement();
  });
});

function createPosition(): PortfolioPositionHoldingSummary {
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
  };
}
