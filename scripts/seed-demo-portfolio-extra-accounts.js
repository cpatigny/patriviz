#!/usr/bin/env node

const {
  hasSeedHelpFlag,
  printSeedUsage,
  seedDemoPortfolio,
} = require('./seed-demo-portfolio-runner.js');

if (hasSeedHelpFlag(process.argv)) {
  printSeedUsage('extra');
  process.exit(0);
}

seedDemoPortfolio('extra')
  .then((summary) => {
    console.log(
      `Seeded extra demo accounts for profile ${summary.profileId}: ${summary.accounts} accounts, ${summary.positions} positions, ${summary.transactions} transactions, ${summary.taxLots} fiscal history items, ${summary.valuationSnapshots} valuations.`,
    );
  })
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
