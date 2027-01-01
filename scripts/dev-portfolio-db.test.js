const {
  resolveTargetProfileId,
  deletePortfolioDataForProfile,
  getCliOption,
  hasHelpFlag,
} = require('./dev-portfolio-db.js');

describe('dev portfolio database helpers', () => {
  it('refuses implicit and ambiguous cleanup targets before querying', async () => {
    const client = { query: jest.fn() };
    for (const args of [[], ['--email=u', '--profile-id=p']])
      await expect(resolveTargetProfileId(client, args)).rejects.toThrow();
    expect(client.query).not.toHaveBeenCalled();
  });
  it('parses help flags and named CLI options', () => {
    expect(hasHelpFlag(['node', 'script', '--help'])).toBe(true);
    expect(hasHelpFlag(['node', 'script', '-h'])).toBe(true);
    expect(hasHelpFlag(['node', 'script'])).toBe(false);
    expect(
      getCliOption(['node', 'script', '--email=user@example.com'], 'email'),
    ).toBe('user@example.com');
  });

  it('does not issue delete queries when the target profile has no accounts', async () => {
    const client = createFakeClient([
      {
        rowCount: 0,
        rows: [],
      },
    ]);

    await expect(
      deletePortfolioDataForProfile(client, 'profile-1'),
    ).resolves.toEqual({
      accounts: 0,
      positions: 0,
      taxLots: 0,
      transactions: 0,
      valuationSnapshots: 0,
    });
    expect(client.query).toHaveBeenCalledTimes(1);
  });

  it('deletes profile portfolio data in dependency order', async () => {
    const client = createFakeClient([
      {
        rowCount: 2,
        rows: [{ id: 'account-1' }, { id: 'account-2' }],
      },
      { rowCount: 5, rows: [] },
      { rowCount: 4, rows: [] },
      { rowCount: 3, rows: [] },
      { rowCount: 2, rows: [] },
      { rowCount: 2, rows: [] },
    ]);

    await expect(
      deletePortfolioDataForProfile(client, 'profile-1'),
    ).resolves.toEqual({
      accounts: 2,
      positions: 2,
      taxLots: 5,
      transactions: 3,
      valuationSnapshots: 4,
    });

    expect(client.query.mock.calls.map(([sql]) => normalizeSql(sql))).toEqual([
      'SELECT "id" FROM "PortfolioAccount" WHERE "profileId" = $1',
      'DELETE FROM "PortfolioTaxLot" WHERE "portfolioAccountId" = ANY($1::text[])',
      'DELETE FROM "PortfolioValuationSnapshot" WHERE "portfolioPositionId" IN ( SELECT "id" FROM "PortfolioPosition" WHERE "portfolioAccountId" = ANY($1::text[]) )',
      'DELETE FROM "PortfolioTransaction" WHERE "portfolioAccountId" = ANY($1::text[])',
      'DELETE FROM "PortfolioPosition" WHERE "portfolioAccountId" = ANY($1::text[])',
      'DELETE FROM "PortfolioAccount" WHERE "id" = ANY($1::text[])',
    ]);
  });
});

function createFakeClient(results) {
  return {
    query: jest.fn(async () => {
      const result = results.shift();

      if (!result) {
        throw new Error('Unexpected query');
      }

      return result;
    }),
  };
}

function normalizeSql(sql) {
  return sql.replace(/\s+/g, ' ').trim();
}
