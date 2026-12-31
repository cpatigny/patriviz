#!/usr/bin/env node

/**
 * @fileoverview Shared dev-only portfolio database script helpers.
 */

require('dotenv/config');
const { assertLocalDatabase } = require('./local-targets.js');

const { Pool } = require('pg');

const HELP_FLAGS = new Set(['--help', '-h']);

/**
 * Creates a Postgres pool from the local development database URL.
 *
 * @returns {Pool} Postgres connection pool.
 * @throws {Error} When DATABASE_URL is missing.
 */
function createDevDatabasePool() {
  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error('DATABASE_URL is not set');
  }

  if (process.env.NODE_ENV === 'production')
    throw new Error('Development tools cannot run in production');
  assertLocalDatabase(connectionString, 'development');
  return new Pool({ connectionString });
}

/**
 * Checks whether the current command asks for usage output.
 *
 * @param {readonly string[]} argv Process argument list.
 * @returns {boolean} Whether a help flag is present.
 */
function hasHelpFlag(argv) {
  return argv.some((value) => HELP_FLAGS.has(value));
}

/**
 * Checks whether a boolean command-line option is present.
 *
 * @param {readonly string[]} argv Process argument list.
 * @param {string} name Option name without the leading dashes.
 * @returns {boolean} Whether the option is present.
 */
/**
 * Reads a `--name=value` command-line option.
 *
 * @param {readonly string[]} argv Process argument list.
 * @param {string} name Option name without the leading dashes.
 * @returns {string | null} Parsed option value, or null when absent.
 */
function getCliOption(argv, name) {
  const prefix = `--${name}=`;
  const option = argv.find((value) => value.startsWith(prefix));

  return option ? option.slice(prefix.length).trim() : null;
}

/**
 * Resolves the profile receiving a dev portfolio operation.
 *
 * @param {import('pg').PoolClient} client Active Postgres client.
 * @param {readonly string[]} argv Process argument list.
 * @returns {Promise<string>} Target profile id.
 * @throws {Error} When no matching profile is found or the target is ambiguous.
 */
async function resolveTargetProfileId(client, argv) {
  const profileId = getCliOption(argv, 'profile-id');

  if (argv.filter((arg) => /^--(profile-id|email)=/.test(arg)).length !== 1)
    throw new Error('Select exactly one profile using --email or --profile-id');
  if (profileId) {
    await assertProfileExists(client, profileId);
    return profileId;
  }

  const email = getCliOption(argv, 'email');

  if (email) {
    return findProfileIdByEmail(client, email);
  }

  throw new Error(
    'Pass --email=<user email> or --profile-id=<profile id> to choose the target profile.',
  );
}

/**
 * Deletes all portfolio-domain records for one profile while preserving auth
 * and profile records.
 *
 * @param {import('pg').PoolClient} client Active Postgres client.
 * @param {string} profileId Target profile id.
 * @returns {Promise<{
 *   accounts: number;
 *   positions: number;
 *   taxLots: number;
 *   transactions: number;
 *   valuationSnapshots: number;
 * }>} Deleted row counts.
 */
async function deletePortfolioDataForProfile(client, profileId) {
  const accountIdsResult = await client.query(
    'SELECT "id" FROM "PortfolioAccount" WHERE "profileId" = $1',
    [profileId],
  );
  const accountIds = accountIdsResult.rows.map((row) => row.id);

  if (accountIds.length === 0) {
    return {
      accounts: 0,
      positions: 0,
      taxLots: 0,
      transactions: 0,
      valuationSnapshots: 0,
    };
  }

  const taxLots = await client.query(
    'DELETE FROM "PortfolioTaxLot" WHERE "portfolioAccountId" = ANY($1::text[])',
    [accountIds],
  );
  const valuationSnapshots = await client.query(
    `DELETE FROM "PortfolioValuationSnapshot"
     WHERE "portfolioPositionId" IN (
       SELECT "id" FROM "PortfolioPosition"
       WHERE "portfolioAccountId" = ANY($1::text[])
     )`,
    [accountIds],
  );
  const transactions = await client.query(
    'DELETE FROM "PortfolioTransaction" WHERE "portfolioAccountId" = ANY($1::text[])',
    [accountIds],
  );
  const positions = await client.query(
    'DELETE FROM "PortfolioPosition" WHERE "portfolioAccountId" = ANY($1::text[])',
    [accountIds],
  );
  const accounts = await client.query(
    'DELETE FROM "PortfolioAccount" WHERE "id" = ANY($1::text[])',
    [accountIds],
  );

  return {
    accounts: accounts.rowCount,
    positions: positions.rowCount,
    taxLots: taxLots.rowCount,
    transactions: transactions.rowCount,
    valuationSnapshots: valuationSnapshots.rowCount,
  };
}

/**
 * Deletes all portfolio-domain records across every dev profile while
 * preserving auth and profile records.
 *
 * @param {import('pg').PoolClient} client Active Postgres client.
 * @returns {Promise<{
 *   accounts: number;
 *   positions: number;
 *   transactions: number;
 *   valuationSnapshots: number;
 * }>} Deleted row counts.
 */
async function assertProfileExists(client, profileId) {
  const result = await client.query(
    'SELECT "id" FROM "Profile" WHERE "id" = $1 LIMIT 1',
    [profileId],
  );

  if (result.rowCount === 0) {
    throw new Error(`No profile found for id ${profileId}.`);
  }
}

async function findProfileIdByEmail(client, email) {
  const result = await client.query(
    'SELECT "profileId" FROM "User" WHERE lower("email") = lower($1) LIMIT 1',
    [email],
  );

  if (result.rowCount === 0) {
    throw new Error(`No user found for email ${email}.`);
  }

  return result.rows[0].profileId;
}

module.exports = {
  createDevDatabasePool,
  deletePortfolioDataForProfile,
  getCliOption,
  hasHelpFlag,
  resolveTargetProfileId,
};
