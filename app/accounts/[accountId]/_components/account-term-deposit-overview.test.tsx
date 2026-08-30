import { render, screen } from '@testing-library/react';
import { describe, expect, it } from '@jest/globals';

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
import type { PortfolioAccountDetail } from '@/lib/types/portfolio';

import { AccountTermDepositOverview } from './account-term-deposit-overview';

describe('AccountTermDepositOverview', () => {
  it('renders complete contract facts for a term deposit', async () => {
    render(
      await AccountTermDepositOverview({
        account: createAccount({
          name: 'Compte à terme 2028',
          termDepositContract: {
            annualGrossRateBps: 275,
            earlyWithdrawalTerms:
              'Remboursement anticipé possible selon la banque.',
            interestPaymentDetails: null,
            interestPaymentFrequency: 'AT_MATURITY',
            maturityDate: new Date('2028-06-30T00:00:00.000Z'),
            principalAmount: '10000.00',
          },
        }),
        accountSummaryDataPromise: Promise.resolve({
          latestAccountValuation: null,
        }) as never,
      }),
    );

    expect(screen.getByText('Compte à terme')).toBeVisible();
    expect(screen.getByText('Capital placé')).toBeVisible();
    expect(screen.getByText('10 000,00 €')).toBeVisible();
    expect(screen.getByText('2,75 %')).toBeVisible();
    expect(screen.getByText('30/06/2028')).toBeVisible();
  });

  it('keeps incomplete contract guidance exclusive to term-deposit accounts', async () => {
    const incomplete = render(
      await AccountTermDepositOverview({
        account: createAccount({ termDepositContract: null }),
        accountSummaryDataPromise: Promise.resolve({
          latestAccountValuation: null,
        }) as never,
      }),
    );

    expect(
      screen.getByText('Conditions du compte à terme à compléter'),
    ).toBeVisible();
    incomplete.unmount();

    const nonTermDeposit = await AccountTermDepositOverview({
      account: createAccount({ kind: PORTFOLIO_ACCOUNT_KINDS.pea }),
      accountSummaryDataPromise: Promise.resolve({
        latestAccountValuation: null,
      }) as never,
    });

    expect(nonTermDeposit).toBeNull();
  });
});

function createAccount(
  overrides: Partial<PortfolioAccountDetail> = {},
): PortfolioAccountDetail {
  return {
    currency: 'EUR',
    id: 'account-1',
    institution: null,
    isArchived: false,
    kind: PORTFOLIO_ACCOUNT_KINDS.termDeposit,
    name: 'Compte à terme',
    openedAt: new Date('2021-04-12T00:00:00.000Z'),
    ...overrides,
  } as PortfolioAccountDetail;
}
