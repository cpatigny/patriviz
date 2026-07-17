const poolEndMock = jest.fn();
const clientReleaseMock = jest.fn();
const clientQueryMock = jest.fn();

jest.mock('./dev-portfolio-db.js', () => ({
  createDevDatabasePool: jest.fn(() => ({
    connect: jest.fn(async () => ({
      query: clientQueryMock,
      release: clientReleaseMock,
    })),
    end: poolEndMock,
  })),
  hasHelpFlag: jest.fn((argv) =>
    argv.some((value) => value === '--help' || value === '-h'),
  ),
  resolveTargetProfileId: jest.fn(async () => 'profile-demo'),
}));

describe('seed demo portfolio runner', () => {
  beforeEach(() => {
    clientQueryMock.mockReset();
    clientReleaseMock.mockClear();
    poolEndMock.mockClear();
    clientQueryMock.mockImplementation(async (sql) => {
      if (normalizeSql(sql).startsWith('SELECT "id" FROM "PortfolioAccount"')) {
        return { rowCount: 0, rows: [] };
      }

      return { rowCount: 1, rows: [] };
    });
  });

  it('inserts term deposit contract details from the base demo dataset', async () => {
    const { seedDemoPortfolio } = require('./seed-demo-portfolio-runner.js');

    await expect(seedDemoPortfolio('base')).resolves.toEqual(
      expect.objectContaining({
        accounts: 7,
        mode: 'base',
        profileId: 'profile-demo',
      }),
    );

    const termDepositInsert = clientQueryMock.mock.calls.find(([sql]) =>
      normalizeSql(sql).startsWith(
        'INSERT INTO "PortfolioTermDepositContract"',
      ),
    );

    expect(termDepositInsert).toBeDefined();
    expect(termDepositInsert?.[1]).toEqual([
      expect.any(String),
      expect.any(String),
      '15000.00',
      325,
      '2028-09-15',
      'AT_MATURITY',
      null,
      'Sortie anticipée possible avec intérêts recalculés au taux contractuel minoré.',
    ]);
    expect(clientQueryMock).toHaveBeenCalledWith('COMMIT');
    expect(clientReleaseMock).toHaveBeenCalledTimes(1);
    expect(poolEndMock).toHaveBeenCalledTimes(1);
  });
});

function normalizeSql(sql) {
  return sql.replace(/\s+/g, ' ').trim();
}
