describe('performance script helpers', () => {
  it('builds heavy portfolio smoke routes for dashboard and selected accounts', async () => {
    const { buildHeavyPortfolioSmokeRoutes } =
      await import('./smoke-heavy-portfolio.mjs');

    expect(buildHeavyPortfolioSmokeRoutes(['account-a'])).toEqual([
      { label: 'dashboard', path: '/dashboard' },
      { label: 'accounts', path: '/accounts' },
      { label: 'account_1', path: '/accounts/account-a' },
      {
        label: 'account_1_operations',
        path: '/accounts/account-a?opPage=1#operations',
      },
      {
        label: 'account_1_valuations',
        path: '/accounts/account-a?valPage=1#valuations',
      },
    ]);
  });

  it('documents the critical explain query set', async () => {
    const {
      getHeavyPortfolioExplainCoverage,
      listHeavyPortfolioExplainQueriesForTest,
      listHeavyPortfolioExplainQueryNames,
    } = await import('./explain-heavy-portfolio-queries.mjs');

    expect(listHeavyPortfolioExplainQueryNames()).toEqual([
      'dashboard_active_accounts',
      'dashboard_transaction_aggregates',
      'dashboard_latest_position_valuations',
      'dashboard_calculation_transactions',
      'dashboard_calculation_valuations',
      'account_transaction_page',
      'account_valuation_group_dates',
      'account_valuation_group_rows',
      'account_tax_import_batches',
      'account_tax_import_row_status_counts',
    ]);
    expect(getHeavyPortfolioExplainCoverage()).toEqual(
      expect.objectContaining({
        dashboard_calculation_transactions:
          expect.stringContaining('Dashboard'),
        dashboard_latest_position_valuations:
          'Dashboard current valuation and allocation summaries.',
      }),
    );
    expect(
      listHeavyPortfolioExplainQueriesForTest({
        accountId: 'account-1',
        importBatchPageSize: 5,
        importRowPreviewSize: 25,
        profileId: 'profile-1',
        transactionPageSize: 10,
        valuationGroupPageSize: 3,
      }),
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          name: 'dashboard_latest_position_valuations',
          sql: expect.stringContaining('"PortfolioValuationSnapshot"'),
        }),
        expect.objectContaining({
          name: 'account_transaction_page',
          sql: expect.stringContaining('"PortfolioTransaction"'),
        }),
      ]),
    );
  });

  it('parses positive integer options with validation', async () => {
    const { getPositiveIntegerOption, hasCliFlag } =
      await import('./perf-script-helpers.mjs');

    expect(getPositiveIntegerOption(['--runs=4'], 'runs', 2)).toBe(4);
    expect(getPositiveIntegerOption([], 'runs', 2)).toBe(2);
    expect(() => getPositiveIntegerOption(['--runs=0'], 'runs', 2)).toThrow(
      '--runs must be a positive integer.',
    );
    expect(hasCliFlag(['--fail-on-warn'], 'fail-on-warn')).toBe(true);
    expect(hasCliFlag(['--fail-on-warn=false'], 'fail-on-warn')).toBe(false);
  });

  it('formats bytes and normalizes base URLs for smoke output', async () => {
    const { formatBytes, normalizeBaseUrl } =
      await import('./perf-script-helpers.mjs');

    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(1536)).toBe('1.5 KiB');
    expect(normalizeBaseUrl('http://127.0.0.1:3000')).toBe(
      'http://127.0.0.1:3000/',
    );
    expect(normalizeBaseUrl('http://127.0.0.1:3000/')).toBe(
      'http://127.0.0.1:3000/',
    );
  });

  it('calculates percentiles and smoke statuses', async () => {
    const { getPercentile, getSmokeRouteStatus } =
      await import('./perf-script-helpers.mjs');

    expect(getPercentile([100, 200, 300], 0.5)).toBe(200);
    expect(getPercentile([], 0.5)).toBe(0);
    expect(
      getSmokeRouteStatus(
        { failed: false, maxBodyBytes: 1000, medianMs: 1000 },
        { warnBytes: 2000, warnMs: 2500 },
      ),
    ).toBe('OK');
    expect(
      getSmokeRouteStatus(
        { failed: false, maxBodyBytes: 3000, medianMs: 1000 },
        { warnBytes: 2000, warnMs: 2500 },
      ),
    ).toBe('WARN');
    expect(
      getSmokeRouteStatus(
        { failed: true, maxBodyBytes: 1000, medianMs: 1000 },
        { warnBytes: 2000, warnMs: 2500 },
      ),
    ).toBe('FAIL');
  });

  it('resolves target users and rejects ambiguous profile sessions', async () => {
    const { resolvePerfTargetUser } = await import('./perf-script-helpers.mjs');
    const client = {
      query: jest.fn().mockResolvedValue({
        rowCount: 1,
        rows: [
          {
            email: 'owner@example.com',
            profileId: 'profile-1',
            userId: 'user-1',
          },
        ],
      }),
    };

    await expect(
      resolvePerfTargetUser(client, ['--email=owner@example.com']),
    ).resolves.toEqual({
      email: 'owner@example.com',
      profileId: 'profile-1',
      userId: 'user-1',
    });

    client.query.mockResolvedValueOnce({
      rowCount: 2,
      rows: [
        { email: 'a@example.com', profileId: 'profile-1', userId: 'user-a' },
        { email: 'b@example.com', profileId: 'profile-1', userId: 'user-b' },
      ],
    });

    await expect(
      resolvePerfTargetUser(client, ['--profile-id=profile-1']),
    ).rejects.toThrow('The profile has multiple users.');
  });

  it('creates smoke sessions and lists heavy accounts with aggregate counts', async () => {
    const { createPerfSessionToken, listHeavyAccountIds } =
      await import('./perf-script-helpers.mjs');
    const client = {
      query: jest
        .fn()
        .mockResolvedValueOnce({ rowCount: 1, rows: [] })
        .mockResolvedValueOnce({
          rows: [{ id: 'account-large' }, { id: 'account-small' }],
        }),
    };

    const sessionToken = await createPerfSessionToken(client, 'user-1');

    expect(sessionToken).toEqual(expect.any(String));
    expect(client.query).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining('INSERT INTO "Session"'),
      expect.arrayContaining([expect.any(String), sessionToken, 'user-1']),
    );
    await expect(listHeavyAccountIds(client, 'profile-1', 2)).resolves.toEqual([
      'account-large',
      'account-small',
    ]);
    expect(client.query).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining('COALESCE(tx."transactionCount", 0)'),
      ['profile-1', 2],
    );
  });
});
