/**
 * @fileoverview Database helpers for auth integration and Playwright tests.
 *
 * This file seeds allowlist entries, users, and sessions in the isolated test
 * database so auth policy and route protection can be exercised end to end.
 */

import '../../scripts/load-test-env.mjs';

import { randomUUID } from 'node:crypto';

import { Pool } from 'pg';

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error('DATABASE_URL is not set for test auth helpers');
}

const pool = new Pool({ connectionString });

export const testBaseUrl = 'http://127.0.0.1:3001';
export const sessionCookieName = 'authjs.session-token';

export async function disconnectTestDb() {
  await pool.end();
}

export async function resetTestAuthState() {
  await pool.query('DELETE FROM "Session"');
  await pool.query('DELETE FROM "Account"');
  await pool.query('DELETE FROM "User"');
  await pool.query('DELETE FROM "AllowedUser"');
}

export async function seedAllowedUser(email: string, note?: string) {
  const normalizedEmail = email.trim().toLowerCase();
  const result = await pool.query(
    `INSERT INTO "AllowedUser" ("id", "email", "note", "createdAt", "updatedAt")
     VALUES ($1, $2, $3, NOW(), NOW())
     RETURNING "id", "email", "note"`,
    [randomUUID(), normalizedEmail, note ?? null],
  );

  return result.rows[0] as { id: string; email: string; note: string | null };
}

export async function seedAuthenticatedSession(input: {
  email: string;
  name?: string;
  role?: string;
}) {
  const user = await seedUser(input);
  const sessionToken = randomUUID();
  const expires = new Date(Date.now() + 1000 * 60 * 60);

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

export async function seedUser(input: {
  email: string;
  name?: string;
  role?: string;
}) {
  const email = input.email.trim().toLowerCase();
  const userId = randomUUID();

  const userResult = await pool.query(
    `INSERT INTO "User" ("id", "email", "name", "role")
     VALUES ($1, $2, $3, $4)
     RETURNING "id", "email", "name", "role"`,
    [userId, email, input.name ?? null, input.role ?? 'USER'],
  );

  return userResult.rows[0] as {
    id: string;
    email: string;
    name: string | null;
    role: string;
  };
}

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

export async function countUsersByEmail(email: string) {
  const result = await pool.query(
    `SELECT COUNT(*)::int AS "count" FROM "User" WHERE "email" = $1`,
    [email.trim().toLowerCase()],
  );

  return result.rows[0]?.count ?? 0;
}

export async function getUserRoleByEmail(email: string) {
  const result = await pool.query(
    `SELECT "role" FROM "User" WHERE "email" = $1 LIMIT 1`,
    [email.trim().toLowerCase()],
  );

  return (result.rows[0]?.role as string | undefined) ?? null;
}
