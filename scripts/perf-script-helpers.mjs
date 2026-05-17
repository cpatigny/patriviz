#!/usr/bin/env node

/**
 * @fileoverview Shared helpers for local and staging performance scripts.
 */

import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const DEFAULT_SESSION_LIFETIME_HOURS = 4;

/**
 * Reads a `--name=value` command-line option.
 *
 * @param {readonly string[]} argv Process argument list.
 * @param {string} name Option name without the leading dashes.
 * @returns {string | null} Parsed value, or null when absent.
 */
export function getCliOption(argv, name) {
  const prefix = `--${name}=`;
  const option = argv.find((value) => value.startsWith(prefix));

  return option ? option.slice(prefix.length).trim() : null;
}

/**
 * Checks whether a boolean command-line flag is present.
 *
 * @param {readonly string[]} argv Process argument list.
 * @param {string} name Flag name without the leading dashes.
 * @returns {boolean} True when `--name` is present.
 */
export function hasCliFlag(argv, name) {
  return argv.includes(`--${name}`);
}

/**
 * Checks whether an ESM script is being executed directly.
 *
 * @param {string} metaUrl Current module URL.
 * @returns {boolean} True when the module is the process entrypoint.
 */
export function isMainModule(metaUrl) {
  return process.argv[1] === fileURLToPath(metaUrl);
}

/**
 * Normalizes a base URL for route joining.
 *
 * @param {string} value User-provided base URL.
 * @returns {string} Base URL ending with a slash.
 */
export function normalizeBaseUrl(value) {
  return value.endsWith('/') ? value : `${value}/`;
}

/**
 * Parses a positive integer command-line option.
 *
 * @param {readonly string[]} argv Process argument list.
 * @param {string} name Option name without the leading dashes.
 * @param {number} fallback Value used when the option is absent.
 * @returns {number} Parsed positive integer.
 */
export function getPositiveIntegerOption(argv, name, fallback) {
  const rawValue = getCliOption(argv, name);

  if (!rawValue) {
    return fallback;
  }

  const value = Number(rawValue);

  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`--${name} must be a positive integer.`);
  }

  return value;
}

/**
 * Resolves the user and profile receiving a performance check.
 *
 * @param {import('pg').PoolClient} client Active Postgres client.
 * @param {readonly string[]} argv Process argument list.
 * @returns {Promise<{ email: string; profileId: string; userId: string }>}
 * Target user and profile identifiers.
 */
export async function resolvePerfTargetUser(client, argv) {
  const profileId = getCliOption(argv, 'profile-id');
  const email = getCliOption(argv, 'email');

  if (!profileId && !email) {
    throw new Error(
      'Pass --email=<user email> or --profile-id=<profile id> to choose the target profile.',
    );
  }

  const conditions = [];
  const params = [];

  if (profileId) {
    params.push(profileId);
    conditions.push(`"User"."profileId" = $${params.length}`);
  }

  if (email) {
    params.push(email);
    conditions.push(`lower("User"."email") = lower($${params.length})`);
  }

  const result = await client.query(
    `SELECT "User"."id" AS "userId", "User"."email", "User"."profileId"
     FROM "User"
     WHERE ${conditions.join(' AND ')}
     ORDER BY "User"."id" ASC
     LIMIT 2`,
    params,
  );

  if (result.rowCount === 0) {
    throw new Error('No matching user/profile found.');
  }

  if (!email && result.rowCount > 1) {
    throw new Error(
      'The profile has multiple users. Pass --email=<user email> for the smoke session.',
    );
  }

  return {
    email: result.rows[0].email,
    profileId: result.rows[0].profileId,
    userId: result.rows[0].userId,
  };
}

/**
 * Creates a temporary Auth.js database session for a local/staging smoke run.
 *
 * @param {import('pg').PoolClient} client Active Postgres client.
 * @param {string} userId Auth user id.
 * @returns {Promise<string>} Session token that should be sent in the auth
 * cookie.
 */
export async function createPerfSessionToken(client, userId) {
  const sessionToken = randomUUID();
  const expires = new Date(
    Date.now() + DEFAULT_SESSION_LIFETIME_HOURS * 60 * 60 * 1000,
  );

  await client.query(
    `INSERT INTO "Session" ("id", "sessionToken", "userId", "expires")
     VALUES ($1, $2, $3, $4)`,
    [randomUUID(), sessionToken, userId, expires],
  );

  return sessionToken;
}

/**
 * Picks account ids that have the largest amount of account detail history.
 *
 * @param {import('pg').PoolClient} client Active Postgres client.
 * @param {string} profileId Profile whose active accounts should be inspected.
 * @param {number} limit Maximum number of account ids to return.
 * @returns {Promise<string[]>} Account ids ordered from largest history to
 * smallest.
 */
export async function listHeavyAccountIds(client, profileId, limit) {
  const result = await client.query(
    `SELECT account."id",
            COALESCE(tx."transactionCount", 0) +
            COALESCE(snapshot."valuationSnapshotCount", 0) AS "historyCount"
     FROM "PortfolioAccount" account
     LEFT JOIN (
       SELECT "portfolioAccountId", COUNT(*) AS "transactionCount"
       FROM "PortfolioTransaction"
       GROUP BY "portfolioAccountId"
     ) tx ON tx."portfolioAccountId" = account."id"
     LEFT JOIN (
       SELECT position."portfolioAccountId",
              COUNT(snapshot."id") AS "valuationSnapshotCount"
       FROM "PortfolioPosition" position
       INNER JOIN "PortfolioValuationSnapshot" snapshot
         ON snapshot."portfolioPositionId" = position."id"
       GROUP BY position."portfolioAccountId"
     ) snapshot ON snapshot."portfolioAccountId" = account."id"
     WHERE account."profileId" = $1
       AND account."isArchived" = false
     ORDER BY "historyCount" DESC, account."createdAt" ASC
     LIMIT $2`,
    [profileId, limit],
  );

  return result.rows.map((row) => row.id);
}

/**
 * Formats milliseconds into a compact fixed-width string for CLI tables.
 *
 * @param {number} milliseconds Duration in milliseconds.
 * @returns {string} Duration with one decimal place.
 */
export function formatMilliseconds(milliseconds) {
  return `${milliseconds.toFixed(1)} ms`;
}

/**
 * Formats a byte count for compact CLI tables.
 *
 * @param {number} bytes Byte count.
 * @returns {string} Human-readable byte or KiB value.
 */
export function formatBytes(bytes) {
  if (bytes < 1024) {
    return `${bytes} B`;
  }

  return `${(bytes / 1024).toFixed(1)} KiB`;
}

/**
 * Resolves the status label for one smoke route.
 *
 * @param {{ failed: boolean; medianMs: number; maxBodyBytes?: number }} result Route result.
 * @param {{ warnBytes?: number; warnMs: number }} options Warning thresholds.
 * @returns {'FAIL' | 'OK' | 'WARN'} Route status.
 */
export function getSmokeRouteStatus(result, options) {
  if (result.failed) {
    return 'FAIL';
  }

  if (result.medianMs > options.warnMs) {
    return 'WARN';
  }

  if (options.warnBytes && (result.maxBodyBytes ?? 0) > options.warnBytes) {
    return 'WARN';
  }

  return 'OK';
}

/**
 * Calculates a percentile from a sorted numeric list.
 *
 * @param {readonly number[]} sortedValues Ascending numeric values.
 * @param {number} percentile Percentile between 0 and 1.
 * @returns {number} Percentile value.
 */
export function getPercentile(sortedValues, percentile) {
  if (sortedValues.length === 0) {
    return 0;
  }

  const index = Math.min(
    sortedValues.length - 1,
    Math.ceil(sortedValues.length * percentile) - 1,
  );

  return sortedValues[index];
}
