import {
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';
import type React from 'react';

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
import type { PortfolioAccountDetail } from '@/lib/types/portfolio';

import type { AccountDetailServerDataLoaders } from '../_services/account-detail-server-data';

const loadAccountFiscalServerDataMock = jest.fn<() => Promise<unknown>>();
const accountFiscalCardServerMock = jest.fn<
  (props: unknown) => React.ReactNode
>(() => <div>Carte fiscale</div>);

jest.mock('../_services/account-detail-server-data', () => ({
  loadAccountFiscalServerData: () => loadAccountFiscalServerDataMock(),
}));

jest.mock('./account-fiscal-card-server', () => ({
  AccountFiscalCardServer: (props: unknown) =>
    accountFiscalCardServerMock(props),
}));

describe('AccountFiscalSection', () => {
  beforeAll(() => {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: jest.fn((query: string) => ({
        addEventListener: jest.fn(),
        addListener: jest.fn(),
        dispatchEvent: jest.fn(),
        matches: false,
        media: query,
        onchange: null,
        removeEventListener: jest.fn(),
        removeListener: jest.fn(),
      })),
    });
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders a secondary fiscal section title before the fiscal card', async () => {
    loadAccountFiscalServerDataMock.mockResolvedValue({
      positionShells: [],
      taxLots: [],
    });
    const { AccountFiscalSection } = await import('./account-fiscal-section');

    render(
      await AccountFiscalSection({
        account: createAccount(PORTFOLIO_ACCOUNT_KINDS.pea),
        accountDetailDataLoaders: {} as AccountDetailServerDataLoaders,
        billingUsagePromise: Promise.resolve({
          entitlements: {
            accessPlan: 'ESSENTIAL',
            taxHistoryEntryLimit: 0,
          },
          usage: {
            taxHistoryEntryCount: 0,
          },
        }) as never,
      }),
    );

    expect(
      screen.getByRole('heading', { name: 'Fiscalité du compte' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Fiscalité du compte' }),
    ).toHaveClass('text-foreground');
    expect(
      screen.getByText(
        /Paramètres et historiques utilisés pour affiner les estimations fiscales/i,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Comprendre la fiscalité' }),
    ).toBeVisible();
    fireEvent.click(
      screen.getByRole('button', { name: 'Comprendre la fiscalité' }),
    );
    expect(screen.getByTestId('account-faq-active-topic')).toHaveTextContent(
      'Fiscalité',
    );
    expect(
      screen.getByRole('button', {
        name: 'Pourquoi l’estimation est-elle partielle ou indisponible ?',
      }),
    ).toBeVisible();
    expect(screen.getByText('Carte fiscale')).toBeInTheDocument();
    expect(accountFiscalCardServerMock).toHaveBeenCalledWith(
      expect.objectContaining({
        currentPlan: 'ESSENTIAL',
        taxHistoryLimitReached: true,
      }),
    );
  });

  it('does not render or load fiscal data for unsupported account kinds', async () => {
    const { AccountFiscalSection } = await import('./account-fiscal-section');

    const result = await AccountFiscalSection({
      account: createAccount(PORTFOLIO_ACCOUNT_KINDS.livretA),
      accountDetailDataLoaders: {} as AccountDetailServerDataLoaders,
    });

    expect(result).toBeNull();
    expect(loadAccountFiscalServerDataMock).not.toHaveBeenCalled();
  });
});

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
