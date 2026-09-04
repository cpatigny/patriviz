import { describe, expect, it } from '@jest/globals';

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';

import { createAccountSupportAllocation } from './account-support-allocation';

describe('createAccountSupportAllocation', () => {
  it('builds an account allocation from supports and positive cash', () => {
    expect(
      createAccountSupportAllocation({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.pea,
        cashBalance: '250.00',
        positions: [
          {
            portfolioPositionId: 'world',
            positionLabel: 'ETF Monde',
            positionSymbol: 'CW8',
            value: '750.00',
          },
        ],
      }),
    ).toMatchObject({
      hasNegativeCash: false,
      totalValue: 1000,
      rows: [
        { key: 'world', label: 'ETF Monde', percentage: 75, value: 750 },
        { key: 'cash', label: 'Liquidités', percentage: 25, value: 250 },
      ],
    });
  });

  it('groups supports beyond the five largest rows', () => {
    const allocation = createAccountSupportAllocation({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
      cashBalance: '0',
      positions: Array.from({ length: 7 }, (_, index) => ({
        portfolioPositionId: `position-${index}`,
        positionLabel: `Support ${index}`,
        positionSymbol: null,
        value: String(70 - index * 10),
      })),
    });

    expect(allocation?.rows).toHaveLength(6);
    expect(allocation?.rows.at(-1)).toMatchObject({
      key: 'other',
      label: 'Autres',
      value: 30,
    });
  });

  it('keeps the allocation to six rows when cash also needs a segment', () => {
    const allocation = createAccountSupportAllocation({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
      cashBalance: '100',
      positions: Array.from({ length: 7 }, (_, index) => ({
        portfolioPositionId: `position-${index}`,
        positionLabel: `Support ${index}`,
        positionSymbol: null,
        value: String(700 - index * 100),
      })),
    });

    expect(allocation?.rows).toHaveLength(6);
    expect(allocation?.rows.at(-2)).toMatchObject({
      key: 'other',
      label: 'Autres',
      value: 600,
    });
    expect(allocation?.rows.at(-1)).toMatchObject({
      key: 'cash',
      label: 'Liquidités',
      value: 100,
    });
  });

  it('excludes negative cash and flags it instead of charting it', () => {
    const allocation = createAccountSupportAllocation({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
      cashBalance: '-50',
      positions: [
        {
          portfolioPositionId: 'stock',
          positionLabel: 'Action',
          positionSymbol: null,
          value: '500',
        },
      ],
    });

    expect(allocation).toMatchObject({
      hasNegativeCash: true,
      totalValue: 500,
    });
    expect(allocation?.rows).toHaveLength(1);
  });

  it('does not create a donut for a balance-only account', () => {
    expect(
      createAccountSupportAllocation({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.livretA,
        cashBalance: '1000',
        positions: [],
      }),
    ).toBeNull();
  });
});
