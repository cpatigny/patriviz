/**
 * @fileoverview Auth and user fixtures for integration and Playwright tests.
 */

import { createHmac, randomUUID } from 'node:crypto';

import currentLegalDocuments from '../../legal/current-documents.json';
import { normalizeEmail } from '../../lib/auth/email';
import { USER_ROLES, USER_STATUSES } from '../../lib/constants/auth';
import type { UserRole, UserStatus } from '../../lib/types/auth';
import {
  pool,
  seedSensitiveAuthReadiness,
  testSessionLifetimeMs,
} from './test-db-lifecycle';

type TestBillingPlan = 'ESSENTIAL' | 'PRO';

/**
 * Creates a persisted user and matching session row so browser tests can start
 * from an authenticated state without going through Google OAuth.
 */
export async function seedAuthenticatedSession(input: {
  email: string;
  name?: string;
  role?: UserRole;
  sensitiveAuthVerifiedAt?: Date | null;
  skipGlobalLegalAcceptance?: boolean;
  skipInvitation?: boolean;
  status?: UserStatus;
}) {
  const user = await seedUser(input);
  if (!input.skipInvitation) {
    await pool.query(
      `INSERT INTO "AllowedGoogleEmail" ("id", "email", "createdByUserId", "updatedByUserId", "createdAt", "updatedAt")
       VALUES ($1, $2, $3, $3, NOW(), NOW()) ON CONFLICT ("email") DO NOTHING`,
      [randomUUID(), user.email, user.id],
    );
  }
  const sessionToken = randomUUID();
  const expires = new Date(Date.now() + testSessionLifetimeMs);

  await pool.query(
    `INSERT INTO "Session" ("id", "sessionToken", "userId", "expires")
     VALUES ($1, $2, $3, $4)`,
    [randomUUID(), sessionToken, user.id, expires],
  );

  if (input.sensitiveAuthVerifiedAt) {
    await seedSensitiveAuthReadiness({
      sessionToken,
      userId: user.id,
      verifiedAt: input.sensitiveAuthVerifiedAt,
    });
  }

  if (!input.skipGlobalLegalAcceptance) {
    await seedGlobalLegalAcceptance({
      profileId: user.profileId,
      userId: user.id,
    });
  }

  return {
    user,
    sessionToken,
    expires,
  };
}

/**
 * Inserts the current app-wide legal acceptance for authenticated fixtures that
 * should bypass the protected shell gate.
 *
 * @param input Persisted user and profile identifiers.
 */
export async function seedGlobalLegalAcceptance(input: {
  profileId: string;
  userId: string;
}) {
  const subjectHash = getTestLegalAcceptanceSubjectHash(input.userId);

  await pool.query(
    `INSERT INTO "LegalAcceptance" (
       "id",
       "profileId",
       "userId",
       "subjectHash",
       "source",
       "acceptedAt",
       "termsVersion",
       "subscriptionTermsVersion",
       "privacyVersion",
       "termsHash",
       "subscriptionTermsHash",
       "privacyHash",
       "createdAt"
     )
     VALUES ($1, $2, $3, $4, 'APP_GATE', NOW(), $5, NULL, $6, $7, NULL, $8, NOW())
     ON CONFLICT DO NOTHING`,
    [
      randomUUID(),
      input.profileId,
      input.userId,
      subjectHash,
      currentLegalDocuments.terms.version,
      currentLegalDocuments.privacy.version,
      currentLegalDocuments.terms.hash,
      currentLegalDocuments.privacy.hash,
    ],
  );
}

/**
 * Inserts the current checkout legal acceptance for paid-plan fixtures that
 * should bypass the subscription terms gate.
 *
 * @param input Persisted user and profile identifiers.
 */
export async function seedCheckoutLegalAcceptance(input: {
  profileId: string;
  userId: string;
}) {
  const subjectHash = getTestLegalAcceptanceSubjectHash(input.userId);

  await pool.query(
    `INSERT INTO "LegalAcceptance" (
       "id",
       "profileId",
       "userId",
       "subjectHash",
       "source",
       "acceptedAt",
       "termsVersion",
       "subscriptionTermsVersion",
       "privacyVersion",
       "termsHash",
       "subscriptionTermsHash",
       "privacyHash",
       "createdAt"
     )
     VALUES ($1, $2, $3, $4, 'CHECKOUT', NOW(), $5, $6, $7, $8, $9, $10, NOW())
     ON CONFLICT DO NOTHING`,
    [
      randomUUID(),
      input.profileId,
      input.userId,
      subjectHash,
      currentLegalDocuments.terms.version,
      currentLegalDocuments.subscriptionTerms.version,
      currentLegalDocuments.privacy.version,
      currentLegalDocuments.terms.hash,
      currentLegalDocuments.subscriptionTerms.hash,
      currentLegalDocuments.privacy.hash,
    ],
  );
}

/**
 * Inserts a User row with the requested role for auth integration tests.
 */
export async function seedUser(input: {
  deletedAt?: Date | null;
  email: string;
  name?: string;
  role?: UserRole;
  status?: UserStatus;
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
    `INSERT INTO "User" ("id", "profileId", "email", "name", "role", "status", "deletedAt")
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING "id", "profileId", "email", "name", "role", "status"`,
    [
      userId,
      profileId,
      email,
      input.name ?? null,
      input.role ?? USER_ROLES.user,
      input.status ?? USER_STATUSES.active,
      input.deletedAt ?? null,
    ],
  );

  return userResult.rows[0] as {
    id: string;
    profileId: string;
    email: string;
    name: string | null;
    role: UserRole;
    status: UserStatus;
  };
}

/**
 * Inserts an active local billing subscription for one test profile.
 *
 * @param input Profile and plan that should receive paid entitlements.
 */
export async function seedActiveBillingSubscription(input: {
  plan?: TestBillingPlan;
  profileId: string;
}) {
  const plan = input.plan ?? 'PRO';

  await pool.query(
    `INSERT INTO "BillingSubscription" (
       "id",
       "profileId",
       "plan",
       "subscriptionStatus",
       "priceId",
       "currentPeriodEnd",
       "cancelAtPeriodEnd",
       "lastStripeSyncAt",
       "createdAt",
       "updatedAt"
     )
     VALUES ($1, $2, $3, 'ACTIVE', $4, NOW() + INTERVAL '30 days', FALSE, NOW(), NOW(), NOW())
     ON CONFLICT ("profileId") DO UPDATE SET
       "plan" = EXCLUDED."plan",
       "subscriptionStatus" = EXCLUDED."subscriptionStatus",
       "priceId" = EXCLUDED."priceId",
       "currentPeriodEnd" = EXCLUDED."currentPeriodEnd",
       "cancelAtPeriodEnd" = EXCLUDED."cancelAtPeriodEnd",
       "lastStripeSyncAt" = EXCLUDED."lastStripeSyncAt",
       "updatedAt" = NOW()`,
    [
      randomUUID(),
      input.profileId,
      plan,
      plan === 'ESSENTIAL' ? 'price_test_essential' : 'price_test_pro',
    ],
  );
}

/**
 * Returns the minimal function contracts the auth policy factories expect.
 */
export function createAuthPolicyTestDb() {
  return {
    async hasActiveOwner(excludingEmail: string) {
      const result = await pool.query(
        `SELECT EXISTS(
          SELECT 1 FROM "User"
          WHERE "role" = $1 AND "email" <> $2 AND "deletedAt" IS NULL
        ) AS "exists"`,
        [USER_ROLES.owner, excludingEmail],
      );

      return Boolean(result.rows[0]?.exists);
    },
    async updateUserRoleByEmail(email: string, role: UserRole) {
      const result = await pool.query(
        `UPDATE "User" SET "role" = $2 WHERE "email" = $1 AND "deletedAt" IS NULL`,
        [email, role],
      );

      return result.rowCount ?? 0;
    },
    async isUserBannedByEmail(email: string) {
      const result = await pool.query(
        `SELECT EXISTS(
          SELECT 1 FROM "User"
          WHERE "email" = $1 AND "status" = $2 AND "deletedAt" IS NULL
        ) AS "exists"`,
        [email, USER_STATUSES.banned],
      );

      return Boolean(result.rows[0]?.exists);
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
 * Reads the stored status for a user after admin account actions mutate it.
 */
export async function getUserStatusByEmail(email: string) {
  const result = await pool.query(
    `SELECT "status" FROM "User" WHERE "email" = $1 LIMIT 1`,
    [normalizeTestEmail(email)],
  );

  return (result.rows[0]?.status as string | undefined) ?? null;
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

function getTestLegalAcceptanceSubjectHash(userId: string) {
  const secret = process.env.LEGAL_AUDIT_SECRET;

  if (!secret) {
    throw new Error('LEGAL_AUDIT_SECRET is required for legal fixtures.');
  }

  return createHmac('sha256', secret).update(userId).digest('hex');
}
