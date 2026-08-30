import { render, screen } from '@testing-library/react';

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
import type { PortfolioAccountDetail } from '@/lib/types/portfolio';

import { AccountSummarySection } from './account-summary-section';

describe('AccountSummarySection', () => {
  it('keeps term-deposit contract facts beside one financial valuation', async () => {
    render(
      await AccountSummarySection({
        account: {
          currency: 'EUR',
          id: 'term-deposit-1',
          institution: 'Banque',
          isArchived: false,
          kind: PORTFOLIO_ACCOUNT_KINDS.termDeposit,
          name: 'Compte à terme 2028',
          openedAt: new Date('2021-04-12T00:00:00.000Z'),
          termDepositContract: {
            annualGrossRateBps: 275,
            earlyWithdrawalTerms: null,
            interestPaymentDetails: null,
            interestPaymentFrequency: 'AT_MATURITY',
            maturityDate: new Date('2028-06-30T00:00:00.000Z'),
            principalAmount: '10000.00',
          },
        } as PortfolioAccountDetail,
        accountDetailDataPromises: {
          positionShells: Promise.resolve([]),
          transactions: Promise.resolve([]),
          valuationHistoryPresence: Promise.resolve({
            hasAnyValuationSnapshots: false,
          }),
          valuationSnapshots: Promise.resolve([]),
        } as never,
        accountSummaryDataPromise: Promise.resolve({
          accountCashBalance: '0.00',
          accountUnrealizedGainLoss: null,
          accountUnrealizedGainTaxEstimate: null,
          estimatedAt: new Date('2026-05-10T00:00:00.000Z'),
          hasTaxLots: false,
          latestAccountValuation: {
            cashBalance: '0.00',
            positionValueTotal: '0.00',
            positions: [],
            totalValue: '10250.00',
            valuationCoverage: {
              isComplete: true,
              totalPositionsCount: 1,
              valuedPositionsCount: 1,
            },
            valuedAt: new Date('2026-05-02T00:00:00.000Z'),
          },
        }) as never,
        profile: {} as never,
      }),
    );

    expect(screen.getAllByText('10 250,00 €')).toHaveLength(1);
    expect(screen.getByText('Capital placé')).toBeVisible();
    expect(screen.getByText('10 000,00 €')).toBeVisible();
    expect(screen.getByText('2,75 %')).toBeVisible();
    expect(screen.getByText('30/06/2028')).toBeVisible();
    expect(screen.getByText('À l’échéance')).toBeVisible();
    expect(screen.queryByText('Valeur suivie')).not.toBeInTheDocument();
  });
});
