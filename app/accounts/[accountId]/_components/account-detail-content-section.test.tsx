import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { render } from '@testing-library/react';
import type React from 'react';

import type { ProfileSummary } from '@/lib/auth/profile';
import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
import type { PortfolioAccountDetail } from '@/lib/types/portfolio';

import { ACCOUNT_DETAIL_TAB_VALUES } from './account-detail-tab-values';

const loadAccountDetailContentServerDataMock =
  jest.fn<(input: unknown) => Promise<unknown>>();
const accountDetailContentMock = jest.fn<(props: unknown) => React.ReactNode>(
  () => <section>Contenu du compte</section>,
);

jest.mock('../_services/account-detail-server-data', () => ({
  loadAccountDetailContentServerData: (input: unknown) =>
    loadAccountDetailContentServerDataMock(input),
}));

jest.mock('./account-detail-content', () => ({
  AccountDetailContent: (props: unknown) => accountDetailContentMock(props),
}));

describe('AccountDetailContentSection', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    loadAccountDetailContentServerDataMock.mockResolvedValue({
      corporateActions: [],
      hasAnyTransactions: false,
      hasAnyValuationSnapshots: false,
      hasFundingTransaction: false,
      latestPositionValuations: [],
      positionMetrics: [],
      positions: [],
    });
  });

  it('derives active-panel plan, import, and quota props from billing usage', async () => {
    const { AccountDetailContentSection } =
      await import('./account-detail-content-section');

    render(
      await AccountDetailContentSection({
        account: createAccount(),
        accountDetailDataLoaders: {} as never,
        billingUsagePromise: Promise.resolve({
          entitlements: {
            accessPlan: 'PRO',
            portfolioImportsIncluded: false,
            positionLimit: 0,
            transactionLimit: 0,
            valuationLimit: 0,
          },
          usage: {
            portfolioPositionCount: 0,
            portfolioTransactionCount: 0,
            valuationCount: 0,
          },
        }) as never,
        initialTab: ACCOUNT_DETAIL_TAB_VALUES.positions,
        profile: createProfile(),
      }),
    );

    expect(accountDetailContentMock).toHaveBeenCalledWith(
      expect.objectContaining({
        canUsePortfolioImports: false,
        currentPlan: 'PRO',
        positionLimitReached: true,
        transactionLimitReached: true,
        valuationLimitReached: true,
      }),
    );
  });
});

function createAccount(): PortfolioAccountDetail {
  return {
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    currency: 'EUR',
    id: 'account-1',
    institution: null,
    isArchived: false,
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    name: 'PEA principal',
    openedAt: new Date('2021-04-12T00:00:00.000Z'),
    perAnnuityStartAge: null,
    perAnnuityType: null,
    perContributionDeductibility: null,
    perDeductedContributionShareBps: null,
    taxExitMode: null,
    termDepositContract: null,
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  };
}

function createProfile(): ProfileSummary {
  return {
    displayName: null,
    id: 'profile-1',
    taxCapitalLossCarryforwardAmount: null,
    taxCapitalLossCarryforwards: [],
    taxCapitalLossCarryforwardTaxYear: null,
    taxHouseholdStatus: null,
    taxMarginalIncomeRate: null,
  };
}
