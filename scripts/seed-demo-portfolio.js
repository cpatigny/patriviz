#!/usr/bin/env node

const {
  hasSeedHelpFlag,
  printSeedUsage,
  seedDemoPortfolio,
} = require('./seed-demo-portfolio-runner.js');

if (hasSeedHelpFlag(process.argv)) {
  printSeedUsage('base');
  process.exit(0);
}

seedDemoPortfolio('base')
  .then((summary) => {
    console.log(
      `Seeded base demo portfolio for profile ${summary.profileId}: ${summary.accounts} accounts, ${summary.positions} positions, ${summary.transactions} transactions, ${summary.taxLots} fiscal history items, ${summary.valuationSnapshots} valuations.`,
    );
  })
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
