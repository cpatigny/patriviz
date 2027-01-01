#!/usr/bin/env node

/**
 * @fileoverview Dev-only reset for repeating first-run onboarding tests.
 */

import devPortfolioDb from './dev-portfolio-db.js';
import { isMainModule } from './perf-script-helpers.mjs';

const {
  createDevDatabasePool,
  deletePortfolioDataForProfile,
  hasHelpFlag,
  resolveTargetProfileId,
} = devPortfolioDb;

if (isMainModule(import.meta.url)) {
  if (hasHelpFlag(process.argv)) {
    printUsage();
  } else {
    void resetUserOnboardingData(process.argv)
      .then((summary) => {
        console.log(
          `${process.argv.includes('--confirm') ? 'Applied' : 'Preview (rolled back)'} - Reset onboarding data for profile ${summary.profileId}: ${summary.accounts} accounts, ${summary.positions} positions, ${summary.transactions} transactions, ${summary.valuationSnapshots} valuations, ${summary.taxLots} fiscal history items, ${summary.importBatches} fiscal import batches, ${summary.carryforwards} tax carryforwards.`,
        );
      })
      .catch((error) => {
        console.error(error instanceof Error ? error.message : error);
        process.exitCode = 1;
      });
  }
}

/**
 * Removes app data that can make an existing user bypass onboarding while
 * preserving auth, profile identity, sessions, and allowlist records.
 *
 * @param {readonly string[]} argv Process argument list.
 * @returns {Promise<{
 *   profileId: string;
 *   accounts: number;
 *   carryforwards: number;
 *   importBatches: number;
 *   positions: number;
 *   taxLots: number;
 *   transactions: number;
 *   valuationSnapshots: number;
 * }>} Deleted row counts with target profile id.
 */
export async function resetUserOnboardingData(argv) {
  const pool = createDevDatabasePool();
  const client = await pool.connect();

  try {
    const profileId = await resolveTargetProfileId(client, argv);

    await client.query('BEGIN');
    const importBatches = await client.query(
      'DELETE FROM "PortfolioTaxImportBatch" WHERE "profileId" = $1',
      [profileId],
    );
    const deletedPortfolio = await deletePortfolioDataForProfile(
      client,
      profileId,
    );
    const carryforwards = await client.query(
      'DELETE FROM "ProfileCapitalLossCarryforward" WHERE "profileId" = $1',
      [profileId],
    );

    await client.query(
      `UPDATE "Profile"
       SET "taxHouseholdStatus" = NULL,
           "taxMarginalIncomeRate" = NULL,
           "taxCapitalLossCarryforwardAmount" = NULL,
           "taxCapitalLossCarryforwardTaxYear" = NULL,
           "updatedAt" = NOW()
       WHERE "id" = $1`,
      [profileId],
    );
    await client.query(argv.includes('--confirm') ? 'COMMIT' : 'ROLLBACK');

    return {
      profileId,
      ...deletedPortfolio,
      carryforwards: carryforwards.rowCount,
      importBatches: importBatches.rowCount,
    };
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

function printUsage() {
  console.log(`Resets one existing user profile to the first-run onboarding state while preserving sign-in data.

Preview by default. Append --confirm to commit changes.
Usage:
  npm run dev:reset-onboarding -- --email=you@example.com
  npm run dev:reset-onboarding -- --profile-id=<profile id>

This deletes portfolio accounts, positions, operations, valuations, fiscal lots,
fiscal import batches, and profile tax settings. Auth users, sessions, profile
identity, and allowlist entries are kept.`);
}
