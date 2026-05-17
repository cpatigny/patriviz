#!/usr/bin/env node

/**
 * @fileoverview Dev-only auth user seeder for admin accounts pagination.
 */

import { randomUUID } from 'node:crypto';

import devPortfolioDb from './dev-portfolio-db.js';
import { isMainModule } from './perf-script-helpers.mjs';

const { createDevDatabasePool, getCliOption, hasHelpFlag } = devPortfolioDb;

const DEFAULT_FAKE_USER_COUNT = 60;
const DEFAULT_ALLOWED_EVERY = 3;
const FAKE_USER_EMAIL_PREFIX = 'pagination-user-';
const FAKE_USER_EMAIL_DOMAIN = 'example.test';
const FAKE_PROFILE_NAME_PREFIX = '[Dev pagination]';
const FAKE_ALLOWED_USER_NOTE = 'Fixture locale pour pagination admin';

if (isMainModule(import.meta.url)) {
  if (hasHelpFlag(process.argv)) {
    printUsage();
  } else {
    void seedAdminPaginationUsers(process.argv)
      .then((summary) => {
        console.log(
          `Seeded ${summary.users} fake admin account rows (${summary.allowedUsers} allowlisted).`,
        );
      })
      .catch((error) => {
        console.error(error instanceof Error ? error.message : error);
        process.exitCode = 1;
      });
  }
}

/**
 * Seeds deterministic fake auth users for `/admin/accounts` pagination checks.
 *
 * @param {readonly string[]} argv Process argument list.
 * @returns {Promise<{ allowedUsers: number; users: number }>} Seed summary.
 */
export async function seedAdminPaginationUsers(argv) {
  if (hasHelpFlag(argv)) {
    printUsage();
    return { allowedUsers: 0, users: 0 };
  }

  const options = parseSeedAdminPaginationUsersOptions(argv);
  const pool = createDevDatabasePool();
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    if (options.replace) {
      await deleteFakeAdminPaginationUsers(client);
    }

    const users = createFakeAdminPaginationUsers(options.count);
    const allowedEmails = users
      .filter((user) => shouldAllowlistUser(user.index, options.allowedEvery))
      .map((user) => user.email);

    await insertFakeAdminPaginationUsers(client, users);
    await insertFakeAdminPaginationAllowlistEntries(client, allowedEmails);
    await client.query('COMMIT');

    return {
      allowedUsers: allowedEmails.length,
      users: users.length,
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
 * Parses CLI options for the admin pagination seed.
 *
 * @param {readonly string[]} argv Process argument list.
 * @returns {{ allowedEvery: number; count: number; replace: boolean }} Parsed
 * options.
 */
export function parseSeedAdminPaginationUsersOptions(argv) {
  return {
    allowedEvery: parsePositiveIntegerOption(
      getCliOption(argv, 'allowed-every'),
      DEFAULT_ALLOWED_EVERY,
    ),
    count: parsePositiveIntegerOption(
      getCliOption(argv, 'count'),
      DEFAULT_FAKE_USER_COUNT,
    ),
    replace: argv.includes('--replace'),
  };
}

/**
 * Builds deterministic fake users and profiles for pagination testing.
 *
 * @param {number} count Number of fake auth users to create.
 * @returns {Array<{ email: string; index: number; name: string; profileId: string; userId: string }>}
 * Fake rows ready for persistence.
 */
export function createFakeAdminPaginationUsers(count) {
  return Array.from({ length: count }, (_, index) => {
    const number = index + 1;
    const paddedNumber = String(number).padStart(3, '0');

    return {
      email: `${FAKE_USER_EMAIL_PREFIX}${paddedNumber}@${FAKE_USER_EMAIL_DOMAIN}`,
      index: number,
      name: `${FAKE_PROFILE_NAME_PREFIX} Utilisateur ${paddedNumber}`,
      profileId: randomUUID(),
      userId: randomUUID(),
    };
  });
}

export function shouldAllowlistUser(index, allowedEvery) {
  return allowedEvery > 0 && index % allowedEvery === 0;
}

async function insertFakeAdminPaginationUsers(client, users) {
  for (const user of users) {
    await client.query(
      `INSERT INTO "Profile" ("id", "displayName", "createdAt", "updatedAt")
       VALUES ($1, $2, NOW(), NOW())
       ON CONFLICT ("id") DO NOTHING`,
      [user.profileId, user.name],
    );
    await client.query(
      `INSERT INTO "User" ("id", "profileId", "name", "email", "role")
       VALUES ($1, $2, $3, $4, 'USER')
       ON CONFLICT ("email") DO NOTHING`,
      [user.userId, user.profileId, user.name, user.email],
    );
  }
}

async function insertFakeAdminPaginationAllowlistEntries(client, emails) {
  for (const email of emails) {
    await client.query(
      `INSERT INTO "AllowedUser" ("id", "email", "note", "createdAt", "updatedAt")
       VALUES ($1, $2, $3, NOW(), NOW())
       ON CONFLICT ("email") DO UPDATE
       SET "note" = EXCLUDED."note", "updatedAt" = NOW()`,
      [randomUUID(), email, FAKE_ALLOWED_USER_NOTE],
    );
  }
}

async function deleteFakeAdminPaginationUsers(client) {
  await client.query(
    `DELETE FROM "AllowedUser"
     WHERE "email" LIKE $1`,
    [`${FAKE_USER_EMAIL_PREFIX}%@${FAKE_USER_EMAIL_DOMAIN}`],
  );
  await client.query(
    `DELETE FROM "Profile"
     WHERE "displayName" LIKE $1`,
    [`${FAKE_PROFILE_NAME_PREFIX}%`],
  );
}

function parsePositiveIntegerOption(value, fallback) {
  const parsedValue = Number.parseInt(value ?? '', 10);

  return Number.isInteger(parsedValue) && parsedValue > 0
    ? parsedValue
    : fallback;
}

function printUsage() {
  console.log(`Seeds fake auth users for /admin/accounts pagination testing.

Usage:
  npm run dev:seed-admin-users
  npm run dev:seed-admin-users -- --count=80 --replace
  npm run dev:seed-admin-users -- --count=80 --allowed-every=4 --replace

Options:
  --count=<number>          Number of fake users to create. Defaults to ${DEFAULT_FAKE_USER_COUNT}.
  --allowed-every=<number>  Allowlist every Nth fake user. Defaults to ${DEFAULT_ALLOWED_EVERY}.
  --replace                 Remove previous pagination fake users first.`);
}
