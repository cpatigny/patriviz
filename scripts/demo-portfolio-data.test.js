const {
  BASE_DEMO_ACCOUNTS,
  EXTRA_DEMO_ACCOUNTS,
  getSeedSummary,
  valuationDates,
} = require('./demo-portfolio-data.js');

describe('demo portfolio data', () => {
  it('provides enough base and extra accounts to test account selectors', () => {
    expect(BASE_DEMO_ACCOUNTS.length).toBeGreaterThanOrEqual(6);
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

  it('uses one valuation per shared valuation date for every valued demo position', () => {
    for (const account of [...BASE_DEMO_ACCOUNTS, ...EXTRA_DEMO_ACCOUNTS]) {
      for (const position of account.positions) {
        if (position.valuations.length === 0) {
          continue;
        }

        expect(position.valuations).toHaveLength(
          position.valuationDates?.length ?? valuationDates.length,
        );
        if (position.valuationDates) {
          expect(position.valuationDates).toHaveLength(
            position.valuations.length,
          );
        }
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

      for (const taxLot of account.taxLots ?? []) {
        if (taxLot.positionKey) {
          expect(positionKeys.has(taxLot.positionKey)).toBe(true);
        }
      }
    }
  });

  it('uses quantity and unit price for demo bond transactions', () => {
    const accounts = [...BASE_DEMO_ACCOUNTS, ...EXTRA_DEMO_ACCOUNTS];
    const bondBuyTransactions = accounts.flatMap((account) => {
      const positionsByKey = new Map(
        account.positions.map((position) => [position.key, position]),
      );

      return account.transactions.filter((transaction) => {
        const position = transaction.positionKey
          ? positionsByKey.get(transaction.positionKey)
          : null;

        return position?.assetType === 'BOND' && transaction.kind === 'BUY';
      });
    });

    expect(bondBuyTransactions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          quantity: '10',
          unitPrice: '1030.00',
        }),
        expect.objectContaining({
          quantity: '1',
          unitPrice: '1500',
        }),
      ]),
    );
    expect(
      bondBuyTransactions.every(
        (transaction) => transaction.quantity && transaction.unitPrice,
      ),
    ).toBe(true);
  });

  it('includes coupon income for demo bond positions', () => {
    const accounts = [...BASE_DEMO_ACCOUNTS, ...EXTRA_DEMO_ACCOUNTS];
    const bondIncomeTransactions = accounts.flatMap((account) => {
      const positionsByKey = new Map(
        account.positions.map((position) => [position.key, position]),
      );

      return account.transactions.filter((transaction) => {
        const position = transaction.positionKey
          ? positionsByKey.get(transaction.positionKey)
          : null;

        return (
          position?.assetType === 'BOND' && transaction.kind === 'DIVIDEND'
        );
      });
    });

    expect(bondIncomeTransactions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          amount: '45',
          description: 'Coupon OAT historique',
        }),
      ]),
    );
  });

  it('includes assurance-vie arbitrage movements for operation QA', () => {
    const lifeInsuranceAccount = BASE_DEMO_ACCOUNTS.find(
      (account) => account.key === 'life-insurance',
    );

    expect(lifeInsuranceAccount?.transactions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          amount: '4200',
          feeAmount: '21',
          kind: 'ARBITRAGE_OUT',
          positionKey: 'life-euro-fund',
          transactionGroupId: 'demo-life-arbitrage-2026-03',
        }),
        expect.objectContaining({
          amount: '4179',
          kind: 'ARBITRAGE_IN',
          positionKey: 'life-world-sicav',
          transactionGroupId: 'demo-life-arbitrage-2026-03',
        }),
      ]),
    );
  });

  it('allocates the base assurance-vie deposit through buys', () => {
    const lifeInsuranceAccount = BASE_DEMO_ACCOUNTS.find(
      (account) => account.key === 'life-insurance',
    );
    const totalDeposits = sumTransactionsByKind(
      lifeInsuranceAccount?.transactions ?? [],
      'CASH_DEPOSIT',
    );

    expect(totalDeposits).toBe(106721);
    expect(lifeInsuranceAccount?.transactions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          amount: '55000',
          executedAt: '2018-10-02',
          kind: 'CASH_DEPOSIT',
        }),
        expect.objectContaining({
          amount: '8721',
          executedAt: '2025-02-07',
          kind: 'CASH_DEPOSIT',
        }),
        expect.objectContaining({
          amount: '3000',
          executedAt: '2026-01-12',
          kind: 'CASH_DEPOSIT',
        }),
        expect.objectContaining({
          amount: '50000',
          kind: 'BUY',
          positionKey: 'life-euro-fund',
        }),
        expect.objectContaining({
          amount: '22000',
          kind: 'BUY',
          positionKey: 'life-scpi',
        }),
        expect.objectContaining({
          amount: '12200',
          kind: 'BUY',
          positionKey: 'life-dated-bond',
        }),
      ]),
    );
  });

  it('keeps the base demo portfolio financially coherent for screenshots', () => {
    const metrics = calculateBasePortfolioMetrics();

    expect(metrics.totalValue).toBe(350830);
    expect(metrics.netCashContributions).toBe(288161);
    expect(metrics.totalValue - metrics.netCashContributions).toBe(62669);
    expect(metrics.netCashContributionsByYear).toEqual({
      2018: 55000,
      2019: 32000,
      2020: 63000,
      2021: 11000,
      2022: 20000,
      2023: 30000,
      2024: 18880,
      2025: 28981,
      2026: 29300,
    });
    expect(metrics.cashByAccount).toMatchObject({
      brokerage: 1500,
      'bank-savings': 34200,
      crypto: 800,
      'life-insurance': 3500,
      'pea-core': 2500,
      'retirement-per': 900,
      'term-deposit': 15380,
    });
  });

  it('keeps base demo investment capital stable for screenshot ranges', () => {
    const baseSellTransactions = BASE_DEMO_ACCOUNTS.flatMap((account) =>
      account.transactions.filter((transaction) => transaction.kind === 'SELL'),
    );

    expect(baseSellTransactions).toEqual([]);
  });

  it('includes a screenshot-ready base portfolio with savings and term deposit details', () => {
    const accountsByKey = new Map(
      BASE_DEMO_ACCOUNTS.map((account) => [account.key, account]),
    );

    expect(accountsByKey.get('bank-savings')).toEqual(
      expect.objectContaining({
        kind: 'LIVRET_A',
        name: '[Démo] Livrets réglementés',
      }),
    );
    expect(accountsByKey.get('retirement-per')).toEqual(
      expect.objectContaining({
        kind: 'PER',
        perContributionDeductibility: 'MIXED_OR_UNKNOWN',
        taxExitMode: 'CAPITAL',
      }),
    );
    expect(accountsByKey.get('term-deposit')).toEqual(
      expect.objectContaining({
        kind: 'TERM_DEPOSIT',
        name: '[Démo] Compte à terme 2028',
        termDepositContract: {
          annualGrossRateBps: 325,
          earlyWithdrawalTerms:
            'Sortie anticipée possible avec intérêts recalculés au taux contractuel minoré.',
          interestPaymentDetails: null,
          interestPaymentFrequency: 'AT_MATURITY',
          maturityDate: '2028-09-15',
          principalAmount: '15000.00',
        },
      }),
    );
  });

  it('keeps an extra mature assurance-vie account above both allowance thresholds', () => {
    const lifeInsuranceAccount = EXTRA_DEMO_ACCOUNTS.find(
      (account) => account.key === 'life-esg',
    );
    const lifeInsurancePosition = lifeInsuranceAccount?.positions.find(
      (position) => position.key === 'life-esg-sicav',
    );

    expect(lifeInsuranceAccount).toEqual(
      expect.objectContaining({
        kind: 'LIFE_INSURANCE',
        openedAt: '2017-03-15',
      }),
    );
    expect(lifeInsurancePosition?.valuations.at(-1)).toBe('17000');
    expect(lifeInsuranceAccount?.transactions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          amount: '5100',
          kind: 'POSITION_OPENING',
          positionKey: 'life-esg-sicav',
        }),
      ]),
    );
  });

  it('includes assurance-vie and PER tax edge-case accounts', () => {
    const historicalLifeInsuranceAccount = EXTRA_DEMO_ACCOUNTS.find(
      (account) => account.key === 'life-historical-premiums',
    );
    const mixedPerAccount = EXTRA_DEMO_ACCOUNTS.find(
      (account) => account.key === 'retirement-per-mixed',
    );

    expect(historicalLifeInsuranceAccount).toEqual(
      expect.objectContaining({
        kind: 'LIFE_INSURANCE',
        name: '[Démo+] Assurance-vie Historique',
        openedAt: '2014-04-10',
      }),
    );
    expect(historicalLifeInsuranceAccount?.transactions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          description: 'Versement assurance-vie avant 2017',
          executedAt: '2016-06-15',
          kind: 'CASH_DEPOSIT',
        }),
      ]),
    );
    expect(mixedPerAccount).toEqual(
      expect.objectContaining({
        kind: 'PER',
        name: '[Démo+] PER Mixte',
        perContributionDeductibility: 'MIXED_OR_UNKNOWN',
        perDeductedContributionShareBps: 6000,
        taxExitMode: 'CAPITAL',
      }),
    );
  });

  it('includes fiscal lots for future detailed tax calculation QA', () => {
    const accounts = [...BASE_DEMO_ACCOUNTS, ...EXTRA_DEMO_ACCOUNTS];
    const taxLots = accounts.flatMap((account) => account.taxLots ?? []);
    const kinds = new Set(taxLots.map((taxLot) => taxLot.kind));

    expect(kinds).toEqual(
      new Set([
        'CRYPTO_ACQUISITION',
        'CRYPTO_CONVERSION',
        'CRYPTO_DISPOSAL',
        'EMPLOYEE_SAVINGS_PAYMENT',
        'EMPLOYEE_SAVINGS_PRODUCT',
        'LIFE_INSURANCE_POST_2017_PREMIUM',
        'LIFE_INSURANCE_PRE_2017_PREMIUM',
        'LIFE_INSURANCE_PRODUCT',
        'LIFE_INSURANCE_SOCIAL_CONTRIBUTIONS_PAID',
        'PER_DEDUCTED_PAYMENT',
        'PER_NON_DEDUCTED_PAYMENT',
        'SECURITY_ACQUISITION',
        'SECURITY_DISPOSAL',
        'TRANSFER_IN',
      ]),
    );
    expect(
      taxLots.some(
        (taxLot) =>
          taxLot.kind === 'LIFE_INSURANCE_PRE_2017_PREMIUM' &&
          taxLot.taxRegime === 'LIFE_INSURANCE_PRE_2017',
      ),
    ).toBe(true);
    expect(
      taxLots.some(
        (taxLot) =>
          taxLot.kind === 'EMPLOYEE_SAVINGS_PAYMENT' && taxLot.availableAt,
      ),
    ).toBe(true);
    expect(
      taxLots.some(
        (taxLot) => taxLot.kind === 'TRANSFER_IN' && !taxLot.costBasisAmount,
      ),
    ).toBe(true);
    expect(
      taxLots.some(
        (taxLot) =>
          taxLot.kind === 'SECURITY_DISPOSAL' &&
          taxLot.quantity &&
          !taxLot.costBasisAmount,
      ),
    ).toBe(true);
    expect(
      taxLots.some(
        (taxLot) =>
          taxLot.kind === 'CRYPTO_DISPOSAL' &&
          taxLot.metadata?.cryptoDisposal?.globalAcquisitionCostAmount &&
          taxLot.metadata.cryptoDisposal
            .globalPortfolioValueBeforeDisposalAmount,
      ),
    ).toBe(true);
  });

  it('keeps every demo tax lot dated and documented', () => {
    const taxLots = [...BASE_DEMO_ACCOUNTS, ...EXTRA_DEMO_ACCOUNTS].flatMap(
      (account) => account.taxLots ?? [],
    );

    expect(taxLots.length).toBeGreaterThan(0);
    expect(taxLots.every((taxLot) => taxLot.acquiredAt && taxLot.notes)).toBe(
      true,
    );
  });

  it('covers the account and asset families needed for graph QA', () => {
    const accounts = [...BASE_DEMO_ACCOUNTS, ...EXTRA_DEMO_ACCOUNTS];
    const accountKinds = new Set(accounts.map((account) => account.kind));
    const activeAssetTypes = new Set(
      accounts.flatMap((account) =>
        account.positions
          .filter((position) => !position.isArchived)
          .map((position) => position.assetType),
      ),
    );

    expect(accountKinds).toEqual(
      new Set([
        'PEA',
        'LIFE_INSURANCE',
        'BROKERAGE',
        'CRYPTO',
        'PER',
        'PEE',
        'PERCO',
        'LIVRET_A',
        'LDDS',
        'LEP',
        'PEL',
        'CEL',
        'TERM_DEPOSIT',
        'BANK_SAVINGS_OTHER',
      ]),
    );
    expect(activeAssetTypes).toEqual(
      new Set([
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

  it('includes archived and zero-holding positions for workflow QA', () => {
    const accounts = [...BASE_DEMO_ACCOUNTS, ...EXTRA_DEMO_ACCOUNTS];
    const positions = accounts.flatMap((account) => account.positions);
    const archivedPositions = positions.filter((position) =>
      Boolean(position.isArchived),
    );
    const soldEtf = findPositionWithTransactions(accounts, 'coverage-sold-etf');

    expect(archivedPositions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ assetType: 'STOCK' }),
        expect.objectContaining({ assetType: 'SCPI' }),
        expect.objectContaining({ assetType: 'BOND' }),
      ]),
    );
    expect(soldEtf?.position).toEqual(
      expect.objectContaining({
        assetType: 'ETF',
        valuations: [],
      }),
    );
    expect(soldEtf?.position.isArchived).toBeUndefined();
    expect(calculateSignedQuantity(soldEtf?.transactions ?? [])).toBe(0);
  });

  it('includes named test accounts for pagination and empty-state coverage', () => {
    const testAccounts = EXTRA_DEMO_ACCOUNTS.filter((account) =>
      account.name.includes('Test '),
    );
    const accountsByKey = new Map(
      testAccounts.map((account) => [account.key, account]),
    );

    expect(accountsByKey.get('qa-operation-pagination')).toEqual(
      expect.objectContaining({
        name: '[Démo+] Test pagination opérations',
        transactions: expect.arrayContaining([
          expect.objectContaining({ description: 'QA opération paginée 16' }),
        ]),
      }),
    );
    expect(
      accountsByKey.get('qa-operation-pagination')?.transactions.length,
    ).toBeGreaterThan(10);
    expect(
      accountsByKey.get('qa-valuation-pagination')?.positions[0]
        ?.valuationDates,
    ).toHaveLength(40);
    expect(
      accountsByKey
        .get('qa-valuation-pagination')
        ?.positions.every((position) => position.valuations.length > 21),
    ).toBe(true);
    expect(
      accountsByKey.get('qa-valuation-pagination')?.transactions.length,
    ).toBeGreaterThan(70);
    expect(accountsByKey.get('qa-valuation-complete-later-position')).toEqual(
      expect.objectContaining({
        name: '[Démo+] Test valorisations complètes historique',
        transactions: expect.arrayContaining([
          expect.objectContaining({
            description: 'QA achat historique MSCI World',
          }),
          expect.objectContaining({
            description: 'QA achat Air Liquide plus tard',
          }),
        ]),
      }),
    );
    expect(
      accountsByKey.get('qa-valuation-complete-later-position')?.positions[1]
        ?.valuationDates,
    ).toEqual(['2026-04-30']);
    expect(accountsByKey.get('qa-valuation-incomplete-old-buy')).toEqual(
      expect.objectContaining({
        name: '[Démo+] Test valorisations incomplètes historique',
        transactions: expect.arrayContaining([
          expect.objectContaining({
            description: 'QA achat ancien Air Liquide',
          }),
        ]),
      }),
    );
    expect(accountsByKey.get('qa-empty-brokerage')).toEqual(
      expect.objectContaining({
        name: '[Démo+] Test compte vide CTO',
        positions: [],
        transactions: [],
      }),
    );
    expect(accountsByKey.get('qa-empty-livret-a')).toEqual(
      expect.objectContaining({
        name: '[Démo+] Test livret vide sans solde',
        positions: [],
        transactions: [],
      }),
    );
    expect(
      accountsByKey
        .get('qa-no-valuations')
        ?.positions.every((position) => position.valuations.length === 0),
    ).toBe(true);
  });

  it('includes multi-year volatile histories for chart range QA', () => {
    const accountsByKey = new Map(
      EXTRA_DEMO_ACCOUNTS.map((account) => [account.key, account]),
    );
    const operationPaginationAccount = accountsByKey.get(
      'qa-operation-pagination',
    );
    const longValuationAccount = accountsByKey.get('qa-valuation-pagination');
    const longPositions = longValuationAccount?.positions ?? [];
    const gainSeries = longPositions[0]?.valuations.map(Number) ?? [];
    const lossSeries = longPositions[1]?.valuations.map(Number) ?? [];
    const operationYears = new Set(
      operationPaginationAccount?.transactions.map((transaction) =>
        transaction.executedAt.slice(0, 4),
      ),
    );

    expect(longPositions[0]?.valuationDates?.at(0)).toBe('2023-02-28');
    expect(longPositions[0]?.valuationDates?.at(-1)).toBe('2026-05-28');
    expect(operationYears).toEqual(new Set(['2023', '2024', '2025', '2026']));
    expect(hasAtLeastOneDrawdown(gainSeries)).toBe(true);
    expect(hasAtLeastOneDrawdown(lossSeries)).toBe(true);
    expect(gainSeries.at(-1)).toBeGreaterThan(gainSeries[0]);
    expect(lossSeries.at(-1)).toBeLessThan(lossSeries[0]);
  });

  it('summarizes inserted records for script output', () => {
    expect(getSeedSummary(BASE_DEMO_ACCOUNTS)).toEqual({
      accounts: 7,
      positions: 15,
      taxLots: 14,
      transactions: 49,
      valuationSnapshots: 181,
    });
    expect(getSeedSummary(EXTRA_DEMO_ACCOUNTS)).toEqual({
      accounts: 25,
      positions: 37,
      taxLots: 16,
      transactions: 205,
      valuationSnapshots: 288,
    });
  });
});

function hasAtLeastOneDrawdown(values) {
  return values.some((value, index) => index > 0 && value < values[index - 1]);
}

function findPositionWithTransactions(accounts, positionKey) {
  for (const account of accounts) {
    const position = account.positions.find((item) => item.key === positionKey);

    if (position) {
      return {
        position,
        transactions: account.transactions.filter(
          (transaction) => transaction.positionKey === positionKey,
        ),
      };
    }
  }

  return null;
}

function calculateSignedQuantity(transactions) {
  return transactions.reduce((total, transaction) => {
    if (!transaction.quantity) {
      return total;
    }

    const quantity = Number(transaction.quantity);

    if (transaction.kind === 'BUY') {
      return total + quantity;
    }

    if (transaction.kind === 'SELL') {
      return total - quantity;
    }

    return total;
  }, 0);
}

function calculateBasePortfolioMetrics() {
  return BASE_DEMO_ACCOUNTS.reduce(
    (metrics, account) => {
      const positionValue = account.positions.reduce(
        (total, position) => total + Number(position.valuations.at(-1) ?? 0),
        0,
      );
      const cash = calculateCashBalance(account.kind, account.transactions);
      const netContribution = calculateNetCashContributions(
        account.kind,
        account.transactions,
      );

      metrics.cashByAccount[account.key] = cash;
      metrics.netCashContributions += netContribution;
      metrics.totalValue += isSingleBalanceAccount(account.kind)
        ? positionValue
        : positionValue + cash;

      for (const transaction of account.transactions) {
        const year = transaction.executedAt.slice(0, 4);
        const signedContribution = getSignedNetContribution(
          account.kind,
          transaction,
        );

        if (signedContribution !== 0) {
          metrics.netCashContributionsByYear[year] =
            (metrics.netCashContributionsByYear[year] ?? 0) +
            signedContribution;
        }
      }

      return metrics;
    },
    {
      cashByAccount: {},
      netCashContributions: 0,
      netCashContributionsByYear: {},
      totalValue: 0,
    },
  );
}

function calculateCashBalance(accountKind, transactions) {
  return transactions.reduce(
    (total, transaction) =>
      total +
      getCashDirection(accountKind, transaction.kind) *
        Number(transaction.amount),
    0,
  );
}

function calculateNetCashContributions(accountKind, transactions) {
  return transactions.reduce(
    (total, transaction) =>
      total + getSignedNetContribution(accountKind, transaction),
    0,
  );
}

function getSignedNetContribution(accountKind, transaction) {
  if (
    transaction.kind === 'CASH_DEPOSIT' ||
    (isSingleBalanceAccount(accountKind) &&
      ['BUY', 'ARBITRAGE_IN'].includes(transaction.kind))
  ) {
    return Number(transaction.amount);
  }

  if (
    transaction.kind === 'CASH_WITHDRAWAL' ||
    (isSingleBalanceAccount(accountKind) &&
      ['SELL', 'ARBITRAGE_OUT'].includes(transaction.kind))
  ) {
    return -Number(transaction.amount);
  }

  return 0;
}

function getCashDirection(accountKind, kind) {
  if (isSingleBalanceAccount(accountKind)) {
    if (
      [
        'POSITION_OPENING',
        'BUY',
        'CASH_DEPOSIT',
        'ARBITRAGE_IN',
        'DIVIDEND',
      ].includes(kind)
    ) {
      return 1;
    }

    if (['SELL', 'CASH_WITHDRAWAL', 'ARBITRAGE_OUT', 'FEE'].includes(kind)) {
      return -1;
    }

    return 0;
  }

  if (['CASH_DEPOSIT', 'SELL', 'ARBITRAGE_IN', 'DIVIDEND'].includes(kind)) {
    return 1;
  }

  if (['CASH_WITHDRAWAL', 'BUY', 'ARBITRAGE_OUT', 'FEE'].includes(kind)) {
    return -1;
  }

  return 0;
}

function isSingleBalanceAccount(accountKind) {
  return [
    'BANK_SAVINGS_OTHER',
    'CEL',
    'LDDS',
    'LEP',
    'LIVRET_A',
    'PEL',
    'TERM_DEPOSIT',
  ].includes(accountKind);
}

function sumTransactionsByKind(transactions, kind) {
  return transactions
    .filter((transaction) => transaction.kind === kind)
    .reduce((total, transaction) => total + Number(transaction.amount), 0);
}
