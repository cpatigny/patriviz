const {
  BASE_DEMO_ACCOUNTS,
  EXTRA_DEMO_ACCOUNTS,
  getSeedSummary,
  valuationDates,
} = require('./demo-portfolio-data.js');

describe('demo portfolio data', () => {
  it('provides enough base and extra accounts to test account selectors', () => {
    expect(BASE_DEMO_ACCOUNTS).toHaveLength(4);
    expect(
      BASE_DEMO_ACCOUNTS.length + EXTRA_DEMO_ACCOUNTS.length,
    ).toBeGreaterThan(5);
  });

  it('provides one account with more than five valued positions', () => {
    const extendedAccount = EXTRA_DEMO_ACCOUNTS.find(
      (account) => account.positions.length > 5,
    );

    expect(extendedAccount).toBeDefined();
    expect(
      extendedAccount?.positions.every(
        (position) => position.valuations.length === valuationDates.length,
      ),
    ).toBe(true);
  });

  it('uses one valuation per shared valuation date for every demo position', () => {
    for (const account of [...BASE_DEMO_ACCOUNTS, ...EXTRA_DEMO_ACCOUNTS]) {
      for (const position of account.positions) {
        expect(position.valuations).toHaveLength(valuationDates.length);
        expect(position.valuations.every((value) => Number(value) > 0)).toBe(
          true,
        );
      }
    }
  });

  it('keeps transaction position references valid inside each account', () => {
    for (const account of [...BASE_DEMO_ACCOUNTS, ...EXTRA_DEMO_ACCOUNTS]) {
      const positionKeys = new Set(
        account.positions.map((position) => position.key),
      );

      for (const transaction of account.transactions) {
        if (transaction.positionKey) {
          expect(positionKeys.has(transaction.positionKey)).toBe(true);
        }
      }
    }
  });

  it('uses quantity and unit price for demo bond transactions', () => {
    const accounts = [...BASE_DEMO_ACCOUNTS, ...EXTRA_DEMO_ACCOUNTS];
    const bondTransactions = accounts.flatMap((account) => {
      const positionsByKey = new Map(
        account.positions.map((position) => [position.key, position]),
      );

      return account.transactions.filter((transaction) => {
        const position = transaction.positionKey
          ? positionsByKey.get(transaction.positionKey)
          : null;

        return position?.assetType === 'BOND';
      });
    });

    expect(bondTransactions).toHaveLength(1);
    expect(bondTransactions[0]).toEqual(
      expect.objectContaining({
        kind: 'BUY',
        quantity: '2',
        unitPrice: '1250.00',
      }),
    );
  });

  it('covers the account and asset families needed for graph QA', () => {
    const accounts = [...BASE_DEMO_ACCOUNTS, ...EXTRA_DEMO_ACCOUNTS];
    const accountKinds = new Set(accounts.map((account) => account.kind));
    const assetTypes = new Set(
      accounts.flatMap((account) =>
        account.positions.map((position) => position.assetType),
      ),
    );

    expect(accountKinds).toEqual(
      new Set(['PEA', 'LIFE_INSURANCE', 'BROKERAGE', 'CRYPTO']),
    );
    expect([...assetTypes]).toEqual(
      expect.arrayContaining([
        'ETF',
        'STOCK',
        'EURO_FUND',
        'OPCVM',
        'SCPI',
        'FCP',
        'SICAV',
        'BOND',
        'CRYPTO',
        'CASH',
        'FUND',
        'OTHER',
      ]),
    );
  });

  it('summarizes inserted records for script output', () => {
    expect(getSeedSummary(BASE_DEMO_ACCOUNTS)).toEqual({
      accounts: 4,
      positions: 10,
      transactions: 17,
      valuationSnapshots: 60,
    });
    expect(getSeedSummary(EXTRA_DEMO_ACCOUNTS)).toEqual({
      accounts: 5,
      positions: 12,
      transactions: 17,
      valuationSnapshots: 72,
    });
  });
});
