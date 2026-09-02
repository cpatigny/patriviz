import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import type React from 'react';

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
import type { PortfolioAccountDetail } from '@/lib/types/portfolio';

import type { AccountDetailServerDataLoaders } from '../_services/account-detail-server-data';
import { ACCOUNT_DETAIL_TAB_VALUES } from './account-detail-tab-values';

const accountDetailContentSectionMock = jest.fn<
  (props: unknown) => React.ReactNode
>(() => <section>Registre</section>);
const accountFiscalSectionMock = jest.fn<(props: unknown) => React.ReactNode>(
  () => <section>Fiscalité</section>,
);

jest.mock('./account-detail-content-section', () => ({
  AccountDetailContentSection: (props: unknown) =>
    accountDetailContentSectionMock(props),
}));

jest.mock('../_tax/account-fiscal-section', () => ({
  AccountFiscalSection: (props: unknown) => accountFiscalSectionMock(props),
}));

describe('AccountDetailActiveSection', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders the fiscal server section only for the resolved fiscal destination', async () => {
    const { AccountDetailActiveSection } =
      await import('./account-detail-active-section');
    const props = createProps();

    render(
      await AccountDetailActiveSection({
        ...props,
        activeTab: ACCOUNT_DETAIL_TAB_VALUES.fiscal,
      }),
    );

    expect(screen.getByText('Fiscalité')).toBeVisible();
    expect(accountFiscalSectionMock).toHaveBeenCalledTimes(1);
    expect(accountFiscalSectionMock).toHaveBeenCalledWith(
      expect.objectContaining({
        accountDetailDataLoaders: props.accountDetailDataLoaders,
      }),
    );
    expect(accountDetailContentSectionMock).not.toHaveBeenCalled();
  });

  it('delegates each register destination to the existing content owner', async () => {
    const { AccountDetailActiveSection } =
      await import('./account-detail-active-section');
    const props = createProps();

    render(
      await AccountDetailActiveSection({
        ...props,
        activeTab: ACCOUNT_DETAIL_TAB_VALUES.transactions,
      }),
    );

    expect(screen.getByText('Registre')).toBeVisible();
    expect(accountDetailContentSectionMock).toHaveBeenCalledWith(
      expect.objectContaining({
        accountDetailDataLoaders: props.accountDetailDataLoaders,
        initialTab: ACCOUNT_DETAIL_TAB_VALUES.transactions,
      }),
    );
    expect(accountFiscalSectionMock).not.toHaveBeenCalled();
  });

  it('does not render fiscal content when an unresolved fiscal tab is ineligible', async () => {
    const { AccountDetailActiveSection } =
      await import('./account-detail-active-section');

    render(
      await AccountDetailActiveSection({
        ...createProps(),
        account: createAccount(PORTFOLIO_ACCOUNT_KINDS.livretA),
        activeTab: ACCOUNT_DETAIL_TAB_VALUES.fiscal,
      }),
    );

    expect(screen.getByText('Registre')).toBeVisible();
    expect(accountFiscalSectionMock).not.toHaveBeenCalled();
  });
});

function createProps() {
  return {
    account: createAccount(PORTFOLIO_ACCOUNT_KINDS.pea),
    accountDetailDataLoaders: {} as AccountDetailServerDataLoaders,
    billingUsagePromise: Promise.resolve({}) as never,
    profile: {
      displayName: null,
      id: 'profile-1',
      taxCapitalLossCarryforwardAmount: null,
      taxCapitalLossCarryforwards: [],
      taxCapitalLossCarryforwardTaxYear: null,
      taxHouseholdStatus: null,
      taxMarginalIncomeRate: null,
    },
  };
}

function createAccount(kind: PortfolioAccountDetail['kind']) {
  return {
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    currency: 'EUR',
    id: 'account-1',
    institution: null,
    isArchived: false,
    kind,
    name: 'Compte test',
    openedAt: new Date('2021-04-12T00:00:00.000Z'),
    perContributionDeductibility: null,
    taxExitMode: null,
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  } satisfies PortfolioAccountDetail;
}
