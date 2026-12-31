#!/usr/bin/env node

/**
 * @fileoverview Dev-only cleanup for portfolio data scoped to one profile.
 */

const {
  createDevDatabasePool,
  deletePortfolioDataForProfile,
  hasHelpFlag,
  resolveTargetProfileId,
} = require('./dev-portfolio-db.js');

if (hasHelpFlag(process.argv)) {
  printUsage();
  process.exit(0);
}

cleanPortfolioData()
  .then((summary) => {
    console.log(
      `${process.argv.includes('--confirm') ? 'Applied' : 'Preview (rolled back)'} - Deleted portfolio data for profile ${summary.profileId}: ${summary.accounts} accounts, ${summary.positions} positions, ${summary.transactions} transactions, ${summary.valuationSnapshots} valuations, ${summary.taxLots} fiscal history items.`,
    );
  })
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });

/**
 * Removes all portfolio-domain data for the selected profile.
 *
 * @returns {Promise<{
 *   profileId: string;
 *   accounts: number;
 *   positions: number;
 *   taxLots: number;
 *   transactions: number;
 *   valuationSnapshots: number;
 * }>} Deleted row counts with target profile id.
 * @throws {Error} When the target profile cannot be resolved or cleanup fails.
 */
async function cleanPortfolioData() {
  const pool = createDevDatabasePool();
  const client = await pool.connect();

  try {
    const profileId = await resolveTargetProfileId(client, process.argv);

    await client.query('BEGIN');
    const deleted = await deletePortfolioDataForProfile(client, profileId);
    await client.query(
      process.argv.includes('--confirm') ? 'COMMIT' : 'ROLLBACK',
    );

    return {
      profileId,
      ...deleted,
    };
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

/**
 * Prints usage guidance without opening a database connection.
 *
 * @returns {void}
 */
function printUsage() {
  console.log(`Deletes all portfolio data for one profile while preserving auth, profile, and allowlist records.

Preview by default. Append --confirm to commit changes.
Usage:
  npm run dev:clean-portfolio -- --email=you@example.com
  npm run dev:clean-portfolio -- --profile-id=<profile id>

Specify exactly one profile selector.`);
}
