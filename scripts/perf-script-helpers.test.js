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
    const { listHeavyPortfolioExplainQueryNames } =
      await import('./explain-heavy-portfolio-queries.mjs');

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
  });

  it('parses positive integer options with validation', async () => {
    const { getPositiveIntegerOption } =
      await import('./perf-script-helpers.mjs');

    expect(getPositiveIntegerOption(['--runs=4'], 'runs', 2)).toBe(4);
    expect(getPositiveIntegerOption([], 'runs', 2)).toBe(2);
    expect(() => getPositiveIntegerOption(['--runs=0'], 'runs', 2)).toThrow(
      '--runs must be a positive integer.',
    );
  });
});
