describe('heavy portfolio seed plan', () => {
  it('documents the intended production-smoke fixture size', async () => {
    const { buildHeavyPortfolioPlan } =
      await import('./seed-heavy-portfolio-profile.mjs');

    expect(buildHeavyPortfolioPlan()).toEqual({
      accounts: 20,
      importBatches: 100,
      importRows: 1000,
      positions: 300,
      taxLots: 2000,
      transactions: 50000,
      valuationMonths: 120,
      valuationSnapshots: 20000,
    });
  });

  it('keeps valuation history within a realistic ten-year monthly window', async () => {
    const { buildHeavyPortfolioPlan } =
      await import('./seed-heavy-portfolio-profile.mjs');

    expect(buildHeavyPortfolioPlan().valuationMonths).toBe(120);
  });
});
