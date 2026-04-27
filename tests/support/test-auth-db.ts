/**
 * @fileoverview Database helpers for auth integration and Playwright tests.
 *
 * This file seeds allowlist entries, users, and sessions in the isolated test
 * database so auth policy and route protection can be exercised end to end.
 */

import '../../scripts/load-test-env.mjs';

import { randomUUID } from 'node:crypto';

import { Pool } from 'pg';

import { normalizeEmail } from '../../lib/auth/email';
import { USER_ROLES } from '../../lib/constants/auth';

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error('DATABASE_URL is not set for test auth helpers');
}

const pool = new Pool({ connectionString });
const testSessionLifetimeMs = 1000 * 60 * 60;

export const testBaseUrl = 'http://127.0.0.1:3001';
export const sessionCookieName = 'authjs.session-token';

/**
 * Closes the shared test database pool after integration and Playwright runs
 * finish.
 */
export async function disconnectTestDb() {
  await pool.end();
}

/**
 * Removes auth-related rows so each test starts from a clean database state.
 */
export async function resetTestAuthState() {
  await pool.query('DELETE FROM "Session"');
  await pool.query('DELETE FROM "Account"');
  await pool.query('DELETE FROM "User"');
  await pool.query('DELETE FROM "AllowedUser"');
  await pool.query('DELETE FROM "Profile"');
}

/**
 * Inserts an email into the allowlist table used by the sign-in policy.
 */
export async function seedAllowedUser(email: string, note?: string) {
  const normalizedEmail = normalizeTestEmail(email);
  const result = await pool.query(
    `INSERT INTO "AllowedUser" ("id", "email", "note", "createdAt", "updatedAt")
     VALUES ($1, $2, $3, NOW(), NOW())
     RETURNING "id", "email", "note"`,
    [randomUUID(), normalizedEmail, note ?? null],
  );

  return result.rows[0] as { id: string; email: string; note: string | null };
}

/**
 * Returns the minimal Prisma-like contract the allowlist admin mutation helpers
 * expect for reading and mutating entries.
 */
export function createAllowlistAdminDb() {
  return {
    allowedUser: {
      async findUnique(args: {
        where: { email: string } | { id: string };
        select: { id: true } | { id: true; email: true };
      }) {
        const queryValue =
          'email' in args.where ? args.where.email : args.where.id;
        const queryField = 'email' in args.where ? 'email' : 'id';
        const result = await pool.query(
          `SELECT "id", "email" FROM "AllowedUser" WHERE "${queryField}" = $1 LIMIT 1`,
          [queryValue],
        );

        if (!result.rows[0]) {
          return null;
        }

        if ('email' in args.where) {
          return { id: result.rows[0].id as string };
        }

        return {
          id: result.rows[0].id as string,
          email: result.rows[0].email as string,
        };
      },
      async create(args: {
        data: { email: string; note: string | null };
        select: {
          id: true;
          email: true;
          note: true;
          createdAt: true;
          updatedAt: true;
        };
      }) {
        const result = await pool.query(
          `INSERT INTO "AllowedUser" ("id", "email", "note", "createdAt", "updatedAt")
           VALUES ($1, $2, $3, NOW(), NOW())
           RETURNING "id", "email", "note", "createdAt", "updatedAt"`,
          [randomUUID(), args.data.email, args.data.note],
        );

        return result.rows[0] as {
          id: string;
          email: string;
          note: string | null;
          createdAt: Date;
          updatedAt: Date;
        };
      },
      async delete(args: {
        where: { id: string };
        select: { id: true; email: true };
      }) {
        const result = await pool.query(
          `DELETE FROM "AllowedUser"
           WHERE "id" = $1
           RETURNING "id", "email"`,
          [args.where.id],
        );

        return result.rows[0] as {
          id: string;
          email: string;
        };
      },
    },
  };
}

/**
 * Creates a persisted user and matching session row so browser tests can start
 * from an authenticated state without going through Google OAuth.
 */
export async function seedAuthenticatedSession(input: {
  email: string;
  name?: string;
  role?: string;
}) {
  const user = await seedUser(input);
  const sessionToken = randomUUID();
  const expires = new Date(Date.now() + testSessionLifetimeMs);

  await pool.query(
    `INSERT INTO "Session" ("id", "sessionToken", "userId", "expires")
     VALUES ($1, $2, $3, $4)`,
    [randomUUID(), sessionToken, user.id, expires],
  );

  return {
    user,
    sessionToken,
    expires,
  };
}

/**
 * Inserts a User row with the requested role for auth integration tests.
 */
export async function seedUser(input: {
  email: string;
  name?: string;
  role?: string;
}) {
  const email = normalizeTestEmail(input.email);
  const profileId = randomUUID();
  const userId = randomUUID();

  await pool.query(
    `INSERT INTO "Profile" ("id", "displayName", "createdAt", "updatedAt")
     VALUES ($1, $2, NOW(), NOW())`,
    [profileId, input.name ?? null],
  );

  const userResult = await pool.query(
    `INSERT INTO "User" ("id", "profileId", "email", "name", "role")
     VALUES ($1, $2, $3, $4, $5)
     RETURNING "id", "profileId", "email", "name", "role"`,
    [
      userId,
      profileId,
      email,
      input.name ?? null,
      input.role ?? USER_ROLES.user,
    ],
  );

  return userResult.rows[0] as {
    id: string;
    profileId: string;
    email: string;
    name: string | null;
    role: string;
  };
}

/**
 * Returns the minimal Prisma-like contract the auth policy factories expect.
 */
export function createAllowlistReader() {
  return {
    allowedUser: {
      async findUnique(args: {
        where: { email: string };
        select: { id: true };
      }) {
        const result = await pool.query(
          `SELECT "id" FROM "AllowedUser" WHERE "email" = $1 LIMIT 1`,
          [args.where.email],
        );

        if (!result.rows[0]) {
          return null;
        }

        return { id: result.rows[0].id as string };
      },
    },
    user: {
      async updateMany(args: {
        where: { email: string };
        data: { role: string };
      }) {
        const result = await pool.query(
          `UPDATE "User" SET "role" = $2 WHERE "email" = $1`,
          [args.where.email, args.data.role],
        );

        return { count: result.rowCount ?? 0 };
      },
    },
  };
}

/**
 * Counts persisted users for an email so denial paths can assert that no row
 * was created.
 */
export async function countUsersByEmail(email: string) {
  const result = await pool.query(
    `SELECT COUNT(*)::int AS "count" FROM "User" WHERE "email" = $1`,
    [normalizeTestEmail(email)],
  );

  return result.rows[0]?.count ?? 0;
}

/**
 * Counts allowlist entries for a given email.
 */
export async function countAllowedUsersByEmail(email: string) {
  const result = await pool.query(
    `SELECT COUNT(*)::int AS "count" FROM "AllowedUser" WHERE "email" = $1`,
    [normalizeTestEmail(email)],
  );

  return result.rows[0]?.count ?? 0;
}

/**
 * Reads the stored note for an allowlist entry.
 */
export async function getAllowedUserNoteByEmail(email: string) {
  const result = await pool.query(
    `SELECT "note" FROM "AllowedUser" WHERE "email" = $1 LIMIT 1`,
    [normalizeTestEmail(email)],
  );

  return (result.rows[0]?.note as string | null | undefined) ?? null;
}

/**
 * Reads the stored role for a user after auth event handlers mutate the row.
 */
export async function getUserRoleByEmail(email: string) {
  const result = await pool.query(
    `SELECT "role" FROM "User" WHERE "email" = $1 LIMIT 1`,
    [normalizeTestEmail(email)],
  );

  return (result.rows[0]?.role as string | undefined) ?? null;
}

/**
 * Reads the stored user/profile link for a persisted auth user.
 */
export async function getUserProfileLinkByEmail(email: string) {
  const result = await pool.query(
    `SELECT
       "User"."id" AS "userId",
       "User"."profileId" AS "profileId",
       "Profile"."displayName" AS "profileDisplayName"
     FROM "User"
     INNER JOIN "Profile" ON "Profile"."id" = "User"."profileId"
     WHERE "User"."email" = $1
     LIMIT 1`,
    [normalizeTestEmail(email)],
  );

  if (!result.rows[0]) {
    return null;
  }

  return {
    userId: result.rows[0].userId as string,
    profileId: result.rows[0].profileId as string,
    profileDisplayName:
      (result.rows[0].profileDisplayName as string | null | undefined) ?? null,
  };
}

function normalizeTestEmail(email: string) {
  return normalizeEmail(email) ?? '';
}
