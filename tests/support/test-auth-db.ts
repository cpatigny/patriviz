/**
 * @fileoverview Database helpers for auth integration and Playwright tests.
 *
 * This file seeds users and sessions in the isolated test database so auth
 * policy and route protection can be exercised end to end.
 */

import '../../scripts/load-test-env.mjs';

import { randomUUID } from 'node:crypto';

import { Pool, type PoolClient } from 'pg';
import { createClient } from 'redis';

import { normalizeEmail } from '../../lib/auth/email';
import { createSensitiveAuthRedisKey } from '../../lib/auth/sensitive-auth-keys';
import type {
  TaxHouseholdStatus,
  TaxMarginalIncomeRate,
} from '../../lib/auth/profile-tax-settings';
import { USER_ROLES, USER_STATUSES } from '../../lib/constants/auth';
import {
  DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY,
  PORTFOLIO_TAX_IMPORT_KINDS,
  PORTFOLIO_TAX_IMPORT_ROW_STATUSES,
  PORTFOLIO_TAX_IMPORT_STATUSES,
  PORTFOLIO_TAX_LOT_KINDS,
  PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES,
  PORTFOLIO_TAX_EXIT_MODES,
  PORTFOLIO_TRANSACTION_KINDS,
} from '../../lib/constants/portfolio';
import {
  CREATE_PORTFOLIO_TRANSACTION_ERRORS,
  PortfolioTransactionPersistenceError,
} from '../../lib/portfolio/portfolio-transactions';
import { countDeletableAccountBlockingPositions } from '../../lib/portfolio/portfolio-accounts';
import {
  CREATE_PORTFOLIO_POSITION_ERRORS,
  PortfolioPositionPersistenceError,
  UPDATE_PORTFOLIO_POSITION_ERRORS,
} from '../../lib/portfolio/portfolio-positions';
import {
  parseBrokerageTaxImportCsv,
  parseCryptoTaxImportCsv,
  parseEmployeeSavingsTaxImportCsv,
  parseLifeInsuranceTaxImportCsv,
} from '../../lib/portfolio/tax/imports/portfolio-tax-import-csv';
import { getCryptoDisposalImportValidationError } from '../../lib/portfolio/tax/imports/crypto-tax-import-validation';
import type { UserRole, UserStatus } from '../../lib/types/auth';
import type {
  PortfolioAccountKind,
  PortfolioPerContributionDeductibility,
  PortfolioPositionAssetType,
  PortfolioAccountSummary,
  PortfolioTaxExitMode,
  PortfolioPositionSummary,
  PortfolioTaxLotKind,
  PortfolioTaxLotProductType,
  PortfolioTaxLotRegime,
  PortfolioTransactionKind,
  PortfolioTransactionSummary,
  PortfolioValuationSnapshotSummary,
  PortfolioValuationSource,
} from '../../lib/types/portfolio';

const TEST_SENSITIVE_AUTH_PURPOSES = [
  'account-deletion',
  'admin-user-management',
] as const;

const DEFAULT_PORTFOLIO_ACCOUNT_OPENED_AT = new Date(
  '2021-04-12T00:00:00.000Z',
);
const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error('DATABASE_URL is not set for test auth helpers');
}

const pool = new Pool({ connectionString });
const testSessionLifetimeMs = 1000 * 60 * 60;
let testDbDisconnected = false;
let testRedisClient: ReturnType<typeof createClient> | null = null;

export const testBaseUrl = 'http://127.0.0.1:3001';
export const sessionCookieName = 'authjs.session-token';

async function runPortfolioPositionMutation<T>(
  mutate: () => Promise<T>,
  duplicateIsinCode:
    | typeof CREATE_PORTFOLIO_POSITION_ERRORS.duplicateIsin
    | typeof UPDATE_PORTFOLIO_POSITION_ERRORS.duplicateIsin,
) {
  try {
    return await mutate();
  } catch (error) {
    if (isPostgresUniqueConstraintError(error)) {
      throw new PortfolioPositionPersistenceError(duplicateIsinCode);
    }

    throw error;
  }
}

function isPostgresUniqueConstraintError(error: unknown) {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === '23505'
  );
}

/**
 * Closes the shared test database pool after integration and Playwright runs
 * finish.
 */
export async function disconnectTestDb() {
  if (testDbDisconnected) {
    return;
  }

  if (testRedisClient?.isOpen) {
    await testRedisClient.quit();
  }

  await pool.end();
  testDbDisconnected = true;
}

/**
 * Removes auth-related rows so each test starts from a clean database state.
 */
export async function resetTestAuthState() {
  await resetTestSensitiveAuthState();
  await resetTestPortfolioCacheState();
  await pool.query('DELETE FROM "PortfolioTaxLot"');
  await pool.query('DELETE FROM "PortfolioValuationSnapshot"');
  await pool.query('DELETE FROM "PortfolioTransaction"');
  await pool.query('DELETE FROM "PortfolioPosition"');
  await pool.query('DELETE FROM "PortfolioAccount"');
  await pool.query('DELETE FROM "Session"');
  await pool.query('DELETE FROM "Account"');
  await pool.query('DELETE FROM "User"');
  await pool.query('DELETE FROM "Profile"');
}

/**
 * Removes short-lived Redis step-up markers owned by the test environment.
 */
export async function resetTestSensitiveAuthState() {
  const redis = await getTestRedisClient();
  const keyBatches = await Promise.all(
    getTestSensitiveAuthEnvironments().map((environment) =>
      redis.keys(`patriviz:${environment}:sensitive-auth:v1:*`),
    ),
  );
  const keys = keyBatches.flat();

  if (keys.length > 0) {
    await redis.del(keys);
  }
}

/**
 * Removes Redis-backed portfolio read caches owned by the test environment.
 */
export async function resetTestPortfolioCacheState() {
  const redis = await getTestRedisClient();
  const keyBatches = await Promise.all(
    getTestCacheEnvironments().map((environment) =>
      redis.keys(`patriviz:${environment}:cache:v1:*`),
    ),
  );
  const keys = keyBatches.flat();

  if (keys.length > 0) {
    await redis.del(keys);
  }
}

/**
 * Seeds a live step-up marker for E2E users that skip the OAuth flow.
 */
export async function seedSensitiveAuthReadiness(input: {
  purpose?: (typeof TEST_SENSITIVE_AUTH_PURPOSES)[number] | undefined;
  userId: string;
  verifiedAt?: Date | undefined;
}) {
  const redis = await getTestRedisClient();
  const verifiedAt = input.verifiedAt ?? new Date();
  const ttlMs = Math.max(
    1,
    5 * 60 * 1000 - (Date.now() - verifiedAt.getTime()),
  );

  const purposes = input.purpose
    ? [input.purpose]
    : TEST_SENSITIVE_AUTH_PURPOSES;

  await Promise.all(
    getTestSensitiveAuthEnvironments().flatMap((environment) =>
      purposes.map((purpose) =>
        redis.set(
          createSensitiveAuthRedisKey({
            environment,
            purpose,
            userId: input.userId,
          }),
          verifiedAt.toISOString(),
          { PX: ttlMs },
        ),
      ),
    ),
  );
}

function getTestSensitiveAuthEnvironments() {
  return ['test', 'production'];
}

function getTestCacheEnvironments() {
  return ['test', 'production'];
}

async function getTestRedisClient() {
  if (!process.env.REDIS_URL) {
    throw new Error('REDIS_URL is not set for test auth helpers');
  }

  if (testRedisClient?.isReady) {
    return testRedisClient;
  }

  testRedisClient = createClient({ url: process.env.REDIS_URL });
  await testRedisClient.connect();

  return testRedisClient;
}

/**
 * Returns the minimal portfolio-account repository contract used by
 * integration tests.
 */
export function createPortfolioAccountDb() {
  return {
    async archivePortfolioAccountRecord(input: {
      accountId: string;
      profileId: string;
    }) {
      const result = await pool.query(
        `UPDATE "PortfolioAccount"
         SET "isArchived" = TRUE, "updatedAt" = NOW()
         WHERE "id" = $1 AND "profileId" = $2 AND "isArchived" = FALSE`,
        [input.accountId, input.profileId],
      );

      return (result.rowCount ?? 0) > 0;
    },
    async createPortfolioAccountRecord(input: {
      profileId: string;
      name: string;
      kind: PortfolioAccountKind;
      institution: string | null;
      openedAt?: Date;
      currency: string;
    }) {
      const result = await pool.query(
        `INSERT INTO "PortfolioAccount" ("id", "profileId", "name", "kind", "institution", "openedAt", "currency", "isArchived", "createdAt", "updatedAt")
         VALUES ($1, $2, $3, $4, $5, $6, $7, FALSE, NOW(), NOW())
         RETURNING "id", "name", "kind", "institution", "openedAt", "currency", "isArchived", "createdAt", "updatedAt"`,
        [
          randomUUID(),
          input.profileId,
          input.name,
          input.kind,
          input.institution,
          input.openedAt ?? DEFAULT_PORTFOLIO_ACCOUNT_OPENED_AT,
          input.currency,
        ],
      );

      return result.rows[0] as PortfolioAccountSummary;
    },
    async findAccessiblePortfolioAccount(profileId: string, accountId: string) {
      const result = await pool.query(
        `SELECT "id", "kind"
         FROM "PortfolioAccount"
         WHERE "id" = $1 AND "profileId" = $2 AND "isArchived" = FALSE
         LIMIT 1`,
        [accountId, profileId],
      );

      if (!result.rows[0]) {
        return null;
      }

      return {
        id: result.rows[0].id as string,
        kind: result.rows[0].kind as PortfolioAccountKind,
      };
    },
    async findDeletablePortfolioAccount(profileId: string, accountId: string) {
      const result = await pool.query(
        `SELECT "id", "kind", "name"
         FROM "PortfolioAccount"
         WHERE "id" = $1 AND "profileId" = $2 AND "isArchived" = TRUE
         LIMIT 1`,
        [accountId, profileId],
      );

      if (!result.rows[0]) {
        return null;
      }

      return {
        id: result.rows[0].id as string,
        kind: result.rows[0].kind as PortfolioAccountKind,
        name: result.rows[0].name as string,
      };
    },
    async listPortfolioAccountsByProfileId(profileId: string) {
      const result = await pool.query(
        `SELECT "id", "name", "kind", "institution", "openedAt", "currency", "isArchived", "createdAt", "updatedAt"
         FROM "PortfolioAccount"
         WHERE "profileId" = $1 AND "isArchived" = FALSE
         ORDER BY "createdAt" ASC`,
        [profileId],
      );

      return result.rows as PortfolioAccountSummary[];
    },
    async countPortfolioAccountLinkedData(accountId: string) {
      const result = await pool.query(
        `SELECT (
           SELECT COUNT(*)::int FROM "PortfolioPosition" WHERE "portfolioAccountId" = $1
         ) + (
           SELECT COUNT(*)::int FROM "PortfolioTransaction" WHERE "portfolioAccountId" = $1
         ) + (
           SELECT COUNT(*)::int
           FROM "PortfolioValuationSnapshot"
           INNER JOIN "PortfolioPosition"
             ON "PortfolioPosition"."id" = "PortfolioValuationSnapshot"."portfolioPositionId"
           WHERE "PortfolioPosition"."portfolioAccountId" = $1
         ) AS "count"`,
        [accountId],
      );

      return Number(result.rows[0]?.count ?? 0);
    },
    async countPortfolioAccountDeletionBlockingData(
      accountId: string,
      accountKind: PortfolioAccountKind,
    ) {
      const result = await pool.query(
        `SELECT (
           SELECT COUNT(*)::int FROM "PortfolioPosition" WHERE "portfolioAccountId" = $1
         ) AS "positionsCount", (
           SELECT COUNT(*)::int FROM "PortfolioTransaction" WHERE "portfolioAccountId" = $1
         ) AS "transactionsCount", (
           SELECT COUNT(*)::int
           FROM "PortfolioValuationSnapshot"
           INNER JOIN "PortfolioPosition"
             ON "PortfolioPosition"."id" = "PortfolioValuationSnapshot"."portfolioPositionId"
           WHERE "PortfolioPosition"."portfolioAccountId" = $1
         ) AS "valuationSnapshotsCount"`,
        [accountId],
      );
      const row = result.rows[0] ?? {};

      return (
        countDeletableAccountBlockingPositions(
          accountKind,
          Number(row.positionsCount ?? 0),
        ) +
        Number(row.transactionsCount ?? 0) +
        Number(row.valuationSnapshotsCount ?? 0)
      );
    },
    async deletePortfolioAccountRecord(input: {
      accountId: string;
      confirmationName: string;
      profileId: string;
    }) {
      const result = await pool.query(
        `DELETE FROM "PortfolioAccount"
         WHERE "id" = $1
           AND "profileId" = $2
           AND "isArchived" = TRUE
           AND LOWER("name") = LOWER($3)`,
        [input.accountId, input.profileId, input.confirmationName],
      );

      return (result.rowCount ?? 0) > 0;
    },
    async updatePortfolioAccountRecord(input: {
      accountId: string;
      institution: string | null;
      kind: PortfolioAccountKind;
      name: string;
      openedAt: Date;
      profileId: string;
    }) {
      const result = await pool.query(
        `UPDATE "PortfolioAccount"
         SET "name" = $2, "kind" = $3, "institution" = $4, "openedAt" = $5, "updatedAt" = NOW()
         WHERE "id" = $1 AND "profileId" = $6 AND "isArchived" = FALSE
         RETURNING "id", "name", "kind", "institution", "openedAt", "currency", "isArchived", "createdAt", "updatedAt"`,
        [
          input.accountId,
          input.name,
          input.kind,
          input.institution,
          input.openedAt,
          input.profileId,
        ],
      );

      return (result.rows[0] as PortfolioAccountSummary | undefined) ?? null;
    },
  };
}

/**
 * Returns the minimal portfolio-position repository contracts used by
 * integration tests.
 */
export function createPortfolioPositionDb() {
  return {
    async createPortfolioPositionRecord(input: {
      assetType: PortfolioPositionAssetType;
      isin: string | null;
      label: string;
      portfolioAccountId: string;
      symbol: string | null;
    }) {
      const result = await runPortfolioPositionMutation(
        () =>
          pool.query(
            `INSERT INTO "PortfolioPosition" ("id", "portfolioAccountId", "label", "symbol", "isin", "assetType", "isArchived", "createdAt", "updatedAt")
             VALUES ($1, $2, $3, $4, $5, $6, FALSE, NOW(), NOW())
             RETURNING "id", "label", "symbol", "isin", "assetType", "isArchived", "createdAt", "updatedAt"`,
            [
              randomUUID(),
              input.portfolioAccountId,
              input.label,
              input.symbol,
              input.isin,
              input.assetType,
            ],
          ),
        CREATE_PORTFOLIO_POSITION_ERRORS.duplicateIsin,
      );

      return result.rows[0] as PortfolioPositionSummary;
    },
    async findAccessiblePortfolioAccount(profileId: string, accountId: string) {
      const result = await pool.query(
        `SELECT "id", "kind"
         FROM "PortfolioAccount"
         WHERE "id" = $1 AND "profileId" = $2 AND "isArchived" = FALSE
         LIMIT 1`,
        [accountId, profileId],
      );

      if (!result.rows[0]) {
        return null;
      }

      return {
        id: result.rows[0].id as string,
        kind: result.rows[0].kind as PortfolioAccountKind,
      };
    },
    async findAccessiblePortfolioPosition(
      profileId: string,
      accountId: string,
      positionId: string,
    ) {
      const result = await pool.query(
        `SELECT "PortfolioPosition"."id", "PortfolioPosition"."portfolioAccountId", "PortfolioPosition"."assetType",
                "PortfolioAccount"."kind" AS "accountKind"
         FROM "PortfolioPosition"
         INNER JOIN "PortfolioAccount"
           ON "PortfolioAccount"."id" = "PortfolioPosition"."portfolioAccountId"
         WHERE "PortfolioPosition"."id" = $1
           AND "PortfolioPosition"."portfolioAccountId" = $2
           AND "PortfolioAccount"."profileId" = $3
           AND "PortfolioAccount"."isArchived" = FALSE
           AND "PortfolioPosition"."isArchived" = FALSE
         LIMIT 1`,
        [positionId, accountId, profileId],
      );

      if (!result.rows[0]) {
        return null;
      }

      return {
        accountKind: result.rows[0].accountKind as PortfolioAccountKind,
        assetType: result.rows[0].assetType as PortfolioPositionAssetType,
        id: result.rows[0].id as string,
        portfolioAccountId: result.rows[0].portfolioAccountId as string,
      };
    },
    async listPortfolioPositionsByAccountId(accountId: string) {
      const result = await pool.query(
        `SELECT "id", "label", "symbol", "isin", "assetType", "isArchived", "createdAt", "updatedAt"
         FROM "PortfolioPosition"
         WHERE "portfolioAccountId" = $1
         ORDER BY "createdAt" ASC, "id" ASC`,
        [accountId],
      );

      return result.rows as PortfolioPositionSummary[];
    },
    async updatePortfolioPositionRecord(input: {
      assetType: PortfolioPositionAssetType;
      isin: string | null;
      label: string;
      positionId: string;
      portfolioAccountId: string;
      profileId: string;
      symbol: string | null;
    }) {
      const result = await runPortfolioPositionMutation(
        () =>
          pool.query(
            `UPDATE "PortfolioPosition"
             SET "label" = $2, "symbol" = $3, "isin" = $4, "assetType" = $5, "updatedAt" = NOW()
             WHERE "id" = $1
               AND "portfolioAccountId" = $6
               AND "portfolioAccountId" IN (
                 SELECT "id" FROM "PortfolioAccount" WHERE "profileId" = $7 AND "isArchived" = false
               )
             RETURNING "id", "label", "symbol", "isin", "assetType", "isArchived", "createdAt", "updatedAt"`,
            [
              input.positionId,
              input.label,
              input.symbol,
              input.isin,
              input.assetType,
              input.portfolioAccountId,
              input.profileId,
            ],
          ),
        UPDATE_PORTFOLIO_POSITION_ERRORS.duplicateIsin,
      );

      return (result.rows[0] as PortfolioPositionSummary | undefined) ?? null;
    },
    async deletePortfolioPositionRecord(input: {
      accountId: string;
      positionId: string;
      profileId: string;
    }) {
      await pool.query('BEGIN');

      try {
        const countResult = await pool.query(
          `SELECT (
             SELECT COUNT(*)::int FROM "PortfolioTransaction" WHERE "portfolioPositionId" = $1
           ) + (
             SELECT COUNT(*)::int FROM "PortfolioValuationSnapshot" WHERE "portfolioPositionId" = $1
           ) AS "count"`,
          [input.positionId],
        );

        if ((countResult.rows[0]?.count ?? 0) > 0) {
          await pool.query('COMMIT');
          return false;
        }

        const result = await pool.query(
          `DELETE FROM "PortfolioPosition"
           WHERE "id" = $1
             AND "portfolioAccountId" = $2
             AND "portfolioAccountId" IN (
               SELECT "id" FROM "PortfolioAccount" WHERE "profileId" = $3 AND "isArchived" = false
             )`,
          [input.positionId, input.accountId, input.profileId],
        );

        await pool.query('COMMIT');

        return (result.rowCount ?? 0) > 0;
      } catch (error) {
        await pool.query('ROLLBACK');
        throw error;
      }
    },
    async countLinkedPortfolioTransactions(positionId: string) {
      const result = await pool.query(
        `SELECT COUNT(*)::int AS "count"
         FROM "PortfolioTransaction"
         WHERE "portfolioPositionId" = $1`,
        [positionId],
      );

      return result.rows[0]?.count ?? 0;
    },
    async countLinkedPortfolioValuationSnapshots(positionId: string) {
      const result = await pool.query(
        `SELECT COUNT(*)::int AS "count"
         FROM "PortfolioValuationSnapshot"
         WHERE "portfolioPositionId" = $1`,
        [positionId],
      );

      return result.rows[0]?.count ?? 0;
    },
  };
}

/**
 * Returns the minimal portfolio-valuation repository contracts used by
 * integration tests.
 */
export function createPortfolioValuationDb() {
  return {
    async upsertPortfolioValuationSnapshotRecords(
      inputs: readonly {
        portfolioPositionId: string;
        source: PortfolioValuationSource;
        valuedAt: Date;
        value: string;
      }[],
    ) {
      const client = await pool.connect();

      try {
        await client.query('BEGIN');

        const snapshots = [];

        for (const input of inputs) {
          const result = await client.query(
            `INSERT INTO "PortfolioValuationSnapshot" ("id", "portfolioPositionId", "source", "value", "valuedAt", "createdAt", "updatedAt")
             VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
             ON CONFLICT ("portfolioPositionId", "valuedAt")
             DO UPDATE SET
               "source" = EXCLUDED."source",
               "value" = EXCLUDED."value",
               "updatedAt" = NOW()
             RETURNING "id", "portfolioPositionId", "source", "value", "valuedAt", "createdAt", "updatedAt"`,
            [
              randomUUID(),
              input.portfolioPositionId,
              input.source,
              input.value,
              input.valuedAt,
            ],
          );

          const positionResult = await client.query(
            `SELECT "label" AS "positionLabel", "symbol" AS "positionSymbol", "assetType" AS "positionAssetType"
             FROM "PortfolioPosition"
             WHERE "id" = $1
             LIMIT 1`,
            [input.portfolioPositionId],
          );

          snapshots.push(
            mapPortfolioValuationSnapshotRow({
              ...(result.rows[0] as Record<string, unknown>),
              ...(positionResult.rows[0] as Record<string, unknown>),
            }),
          );
        }

        await client.query('COMMIT');

        return snapshots as PortfolioValuationSnapshotSummary[];
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    },
    async findAccessiblePortfolioPosition(
      profileId: string,
      accountId: string,
      positionId: string,
    ) {
      const result = await pool.query(
        `SELECT "PortfolioPosition"."id", "PortfolioPosition"."label", "PortfolioPosition"."symbol", "PortfolioPosition"."isin", "PortfolioPosition"."assetType"
         FROM "PortfolioPosition"
         INNER JOIN "PortfolioAccount"
           ON "PortfolioAccount"."id" = "PortfolioPosition"."portfolioAccountId"
         WHERE "PortfolioPosition"."id" = $1
           AND "PortfolioPosition"."portfolioAccountId" = $2
           AND "PortfolioAccount"."profileId" = $3
           AND "PortfolioAccount"."isArchived" = FALSE
           AND "PortfolioPosition"."isArchived" = FALSE
         LIMIT 1`,
        [positionId, accountId, profileId],
      );

      if (!result.rows[0]) {
        return null;
      }

      return {
        id: result.rows[0].id as string,
        label: result.rows[0].label as string,
        symbol: (result.rows[0].symbol as string | null | undefined) ?? null,
        isin: (result.rows[0].isin as string | null | undefined) ?? null,
        assetType: result.rows[0].assetType as PortfolioPositionAssetType,
      };
    },
    async listPortfolioValuationSnapshotsByAccountId(accountId: string) {
      const result = await pool.query(
        `SELECT
           "PortfolioValuationSnapshot"."id",
           "PortfolioValuationSnapshot"."portfolioPositionId",
           "PortfolioValuationSnapshot"."source",
           "PortfolioValuationSnapshot"."value",
           "PortfolioValuationSnapshot"."valuedAt",
           "PortfolioValuationSnapshot"."createdAt",
           "PortfolioValuationSnapshot"."updatedAt",
           "PortfolioPosition"."label" AS "positionLabel",
           "PortfolioPosition"."symbol" AS "positionSymbol",
           "PortfolioPosition"."assetType" AS "positionAssetType"
         FROM "PortfolioValuationSnapshot"
         INNER JOIN "PortfolioPosition"
           ON "PortfolioPosition"."id" = "PortfolioValuationSnapshot"."portfolioPositionId"
         WHERE "PortfolioPosition"."portfolioAccountId" = $1
         ORDER BY "PortfolioValuationSnapshot"."valuedAt" DESC, "PortfolioValuationSnapshot"."createdAt" DESC, "PortfolioValuationSnapshot"."id" DESC`,
        [accountId],
      );

      return result.rows.map((row) =>
        mapPortfolioValuationSnapshotRow(row as Record<string, unknown>),
      ) as PortfolioValuationSnapshotSummary[];
    },
    async findAccessiblePortfolioValuationSnapshot(
      profileId: string,
      accountId: string,
      snapshotId: string,
    ) {
      const result = await pool.query(
        `SELECT
           "PortfolioValuationSnapshot"."id",
           "PortfolioValuationSnapshot"."portfolioPositionId",
           "PortfolioValuationSnapshot"."source",
           "PortfolioValuationSnapshot"."value",
           "PortfolioValuationSnapshot"."valuedAt",
           "PortfolioValuationSnapshot"."createdAt",
           "PortfolioValuationSnapshot"."updatedAt",
           "PortfolioPosition"."label" AS "positionLabel",
           "PortfolioPosition"."symbol" AS "positionSymbol",
           "PortfolioPosition"."assetType" AS "positionAssetType"
         FROM "PortfolioValuationSnapshot"
         INNER JOIN "PortfolioPosition"
           ON "PortfolioPosition"."id" = "PortfolioValuationSnapshot"."portfolioPositionId"
         INNER JOIN "PortfolioAccount"
           ON "PortfolioAccount"."id" = "PortfolioPosition"."portfolioAccountId"
         WHERE "PortfolioValuationSnapshot"."id" = $1
           AND "PortfolioPosition"."portfolioAccountId" = $2
           AND "PortfolioPosition"."isArchived" = FALSE
           AND "PortfolioAccount"."profileId" = $3
           AND "PortfolioAccount"."isArchived" = FALSE
         LIMIT 1`,
        [snapshotId, accountId, profileId],
      );

      if (!result.rows[0]) {
        return null;
      }

      return mapPortfolioValuationSnapshotRow(
        result.rows[0] as Record<string, unknown>,
      ) as PortfolioValuationSnapshotSummary;
    },
    async updatePortfolioValuationSnapshotRecord(input: {
      accountId: string;
      portfolioPositionId: string;
      profileId: string;
      snapshotId: string;
      valuedAt: Date;
      value: string;
    }) {
      await pool.query('BEGIN');

      try {
        const editableSnapshot = await pool.query(
          `SELECT "PortfolioValuationSnapshot"."id"
           FROM "PortfolioValuationSnapshot"
           INNER JOIN "PortfolioPosition"
             ON "PortfolioPosition"."id" = "PortfolioValuationSnapshot"."portfolioPositionId"
           INNER JOIN "PortfolioAccount"
             ON "PortfolioAccount"."id" = "PortfolioPosition"."portfolioAccountId"
           WHERE "PortfolioValuationSnapshot"."id" = $1
             AND "PortfolioValuationSnapshot"."portfolioPositionId" = $2
             AND "PortfolioPosition"."portfolioAccountId" = $3
             AND "PortfolioAccount"."profileId" = $4
             AND "PortfolioAccount"."isArchived" = false
           LIMIT 1`,
          [
            input.snapshotId,
            input.portfolioPositionId,
            input.accountId,
            input.profileId,
          ],
        );

        if (!editableSnapshot.rows[0]) {
          await pool.query('COMMIT');
          return null;
        }

        const conflictResult = await pool.query(
          `SELECT "id"
           FROM "PortfolioValuationSnapshot"
           WHERE "id" <> $1
             AND "portfolioPositionId" = $2
             AND "valuedAt" = $3
           LIMIT 1`,
          [input.snapshotId, input.portfolioPositionId, input.valuedAt],
        );
        const deletedSnapshotIds = conflictResult.rows[0]
          ? [conflictResult.rows[0].id as string]
          : [];

        if (deletedSnapshotIds[0]) {
          await pool.query(
            `DELETE FROM "PortfolioValuationSnapshot"
             WHERE "id" = $1`,
            [deletedSnapshotIds[0]],
          );
        }

        const result = await pool.query(
          `UPDATE "PortfolioValuationSnapshot"
           SET "value" = $2, "valuedAt" = $3, "updatedAt" = NOW()
           WHERE "id" = $1
           RETURNING "id", "portfolioPositionId", "source", "value", "valuedAt", "createdAt", "updatedAt"`,
          [input.snapshotId, input.value, input.valuedAt],
        );
        const positionResult = await pool.query(
          `SELECT "label" AS "positionLabel", "symbol" AS "positionSymbol", "assetType" AS "positionAssetType"
           FROM "PortfolioPosition"
           WHERE "id" = $1
           LIMIT 1`,
          [input.portfolioPositionId],
        );

        await pool.query('COMMIT');

        return {
          deletedSnapshotIds,
          snapshot: mapPortfolioValuationSnapshotRow({
            ...(result.rows[0] as Record<string, unknown>),
            ...(positionResult.rows[0] as Record<string, unknown>),
          }) as PortfolioValuationSnapshotSummary,
        };
      } catch (error) {
        await pool.query('ROLLBACK');
        throw error;
      }
    },
  };
}

/**
 * Returns the minimal portfolio-transaction repository contracts used by
 * integration tests.
 */
export function createPortfolioTransactionDb() {
  return {
    async createPortfolioTransactionRecord(input: {
      amount: string;
      assetIsin: string | null;
      assetLabel: string | null;
      assetSymbol: string | null;
      assetType: PortfolioPositionAssetType | null;
      currency: string;
      description: string | null;
      executedAt: Date;
      feeAmount: string | null;
      kind: PortfolioTransactionKind;
      portfolioAccountId: string;
      portfolioPositionId: string | null;
      quantity: string | null;
      unitPrice: string | null;
      transactionGroupId?: string | null;
    }) {
      const client = await pool.connect();

      try {
        await client.query('BEGIN');
        await client.query(
          `SELECT "id"
           FROM "PortfolioAccount"
           WHERE "id" = $1
           FOR UPDATE`,
          [input.portfolioAccountId],
        );
        await assertTestTransactionLedgerCanAcceptInput(client, input);

        const result = await client.query(
          `INSERT INTO "PortfolioTransaction" ("id", "portfolioAccountId", "portfolioPositionId", "transactionGroupId", "kind", "amount", "currency", "description", "assetType", "assetLabel", "assetSymbol", "assetIsin", "quantity", "unitPrice", "feeAmount", "executedAt", "createdAt", "updatedAt")
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, NOW(), NOW())
           RETURNING "id", "portfolioPositionId", "transactionGroupId", "kind", "amount", "currency", "description", "assetType", "assetLabel", "assetSymbol", "assetIsin", "quantity", "unitPrice", "feeAmount", "executedAt", "createdAt", "updatedAt"`,
          [
            randomUUID(),
            input.portfolioAccountId,
            input.portfolioPositionId,
            input.transactionGroupId ?? null,
            input.kind,
            input.amount,
            input.currency,
            input.description,
            input.assetType,
            input.assetLabel,
            input.assetSymbol,
            input.assetIsin,
            input.quantity,
            input.unitPrice,
            input.feeAmount,
            input.executedAt,
          ],
        );

        await client.query('COMMIT');

        return mapPortfolioTransactionRow(
          result.rows[0] as Record<string, unknown>,
        ) as PortfolioTransactionSummary;
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    },
    async createPortfolioArbitrageRecord(input: {
      source: {
        amount: string;
        assetIsin: string | null;
        assetLabel: string | null;
        assetSymbol: string | null;
        assetType: PortfolioPositionAssetType | null;
        currency: string;
        description: string | null;
        executedAt: Date;
        feeAmount: string | null;
        kind: PortfolioTransactionKind;
        portfolioAccountId: string;
        portfolioPositionId: string | null;
        profileId: string;
        quantity: string | null;
        unitPrice: string | null;
        transactionGroupId?: string | null;
      };
      target: {
        amount: string;
        assetIsin: string | null;
        assetLabel: string | null;
        assetSymbol: string | null;
        assetType: PortfolioPositionAssetType | null;
        currency: string;
        description: string | null;
        executedAt: Date;
        feeAmount: string | null;
        kind: PortfolioTransactionKind;
        portfolioAccountId: string;
        portfolioPositionId: string | null;
        profileId: string;
        quantity: string | null;
        unitPrice: string | null;
        transactionGroupId?: string | null;
      };
    }) {
      const client = await pool.connect();

      try {
        await client.query('BEGIN');
        await client.query(
          `SELECT "id"
           FROM "PortfolioAccount"
           WHERE "id" = $1
           FOR UPDATE`,
          [input.source.portfolioAccountId],
        );
        await assertTestTransactionLedgerCanAcceptInput(client, input.source);
        const sourceRow = await insertPortfolioTransactionRow(
          client,
          input.source,
        );
        const targetRow = await insertPortfolioTransactionRow(
          client,
          input.target,
        );

        await client.query('COMMIT');

        return [
          mapPortfolioTransactionRow(sourceRow) as PortfolioTransactionSummary,
          mapPortfolioTransactionRow(targetRow) as PortfolioTransactionSummary,
        ] as const;
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    },
    async findAccessiblePortfolioAccount(profileId: string, accountId: string) {
      const result = await pool.query(
        `SELECT "id", "kind"
         FROM "PortfolioAccount"
         WHERE "id" = $1 AND "profileId" = $2 AND "isArchived" = FALSE
         LIMIT 1`,
        [accountId, profileId],
      );

      if (!result.rows[0]) {
        return null;
      }

      return {
        id: result.rows[0].id as string,
        kind: result.rows[0].kind as PortfolioAccountKind,
      };
    },
    async findAccessiblePortfolioPosition(
      profileId: string,
      accountId: string,
      positionId: string,
    ) {
      const result = await pool.query(
        `SELECT "PortfolioPosition"."id", "PortfolioPosition"."label", "PortfolioPosition"."symbol", "PortfolioPosition"."isin", "PortfolioPosition"."assetType"
         FROM "PortfolioPosition"
         INNER JOIN "PortfolioAccount"
           ON "PortfolioAccount"."id" = "PortfolioPosition"."portfolioAccountId"
         WHERE "PortfolioPosition"."id" = $1
           AND "PortfolioPosition"."portfolioAccountId" = $2
           AND "PortfolioAccount"."profileId" = $3
           AND "PortfolioAccount"."isArchived" = FALSE
           AND "PortfolioPosition"."isArchived" = FALSE
         LIMIT 1`,
        [positionId, accountId, profileId],
      );

      if (!result.rows[0]) {
        return null;
      }

      return {
        id: result.rows[0].id as string,
        label: result.rows[0].label as string,
        symbol: (result.rows[0].symbol as string | null | undefined) ?? null,
        isin: (result.rows[0].isin as string | null | undefined) ?? null,
        assetType: result.rows[0].assetType as PortfolioPositionAssetType,
      };
    },
    async listPortfolioTransactionsByAccountId(accountId: string) {
      const result = await pool.query(
        `SELECT "id", "portfolioPositionId", "transactionGroupId", "kind", "amount", "currency", "description", "assetType", "assetLabel", "assetSymbol", "assetIsin", "quantity", "unitPrice", "feeAmount", "executedAt", "createdAt", "updatedAt"
         FROM "PortfolioTransaction"
         WHERE "portfolioAccountId" = $1
         ORDER BY "executedAt" DESC, "createdAt" DESC, "id" DESC`,
        [accountId],
      );

      return result.rows.map((row) => ({
        ...row,
        amount: normalizeDecimalString(row.amount),
        feeAmount: row.feeAmount ? normalizeDecimalString(row.feeAmount) : null,
        quantity: row.quantity ? normalizeDecimalString(row.quantity) : null,
        unitPrice: row.unitPrice ? normalizeDecimalString(row.unitPrice) : null,
      })) as PortfolioTransactionSummary[];
    },
  };
}

async function insertPortfolioTransactionRow(
  client: PoolClient,
  input: {
    amount: string;
    assetIsin: string | null;
    assetLabel: string | null;
    assetSymbol: string | null;
    assetType: PortfolioPositionAssetType | null;
    currency: string;
    description: string | null;
    executedAt: Date;
    feeAmount: string | null;
    kind: PortfolioTransactionKind;
    portfolioAccountId: string;
    portfolioPositionId: string | null;
    quantity: string | null;
    transactionGroupId?: string | null;
    unitPrice: string | null;
  },
) {
  const result = await client.query(
    `INSERT INTO "PortfolioTransaction" ("id", "portfolioAccountId", "portfolioPositionId", "transactionGroupId", "kind", "amount", "currency", "description", "assetType", "assetLabel", "assetSymbol", "assetIsin", "quantity", "unitPrice", "feeAmount", "executedAt", "createdAt", "updatedAt")
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, NOW(), NOW())
     RETURNING "id", "portfolioPositionId", "transactionGroupId", "kind", "amount", "currency", "description", "assetType", "assetLabel", "assetSymbol", "assetIsin", "quantity", "unitPrice", "feeAmount", "executedAt", "createdAt", "updatedAt"`,
    [
      randomUUID(),
      input.portfolioAccountId,
      input.portfolioPositionId,
      input.transactionGroupId ?? null,
      input.kind,
      input.amount,
      input.currency,
      input.description,
      input.assetType,
      input.assetLabel,
      input.assetSymbol,
      input.assetIsin,
      input.quantity,
      input.unitPrice,
      input.feeAmount,
      input.executedAt,
    ],
  );

  return result.rows[0] as Record<string, unknown>;
}

/**
 * Creates a persisted user and matching session row so browser tests can start
 * from an authenticated state without going through Google OAuth.
 */
export async function seedAuthenticatedSession(input: {
  email: string;
  name?: string;
  role?: UserRole;
  sensitiveAuthVerifiedAt?: Date | null;
  status?: UserStatus;
}) {
  const user = await seedUser(input);
  const sessionToken = randomUUID();
  const expires = new Date(Date.now() + testSessionLifetimeMs);

  await pool.query(
    `INSERT INTO "Session" ("id", "sessionToken", "userId", "expires")
     VALUES ($1, $2, $3, $4)`,
    [randomUUID(), sessionToken, user.id, expires],
  );

  if (input.sensitiveAuthVerifiedAt) {
    await seedSensitiveAuthReadiness({
      userId: user.id,
      verifiedAt: input.sensitiveAuthVerifiedAt,
    });
  }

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
 * Inserts a portfolio account for the requested profile owner.
 */
export async function seedPortfolioAccount(input: {
  profileId: string;
  name: string;
  kind: PortfolioAccountKind;
  institution?: string;
  openedAt?: Date;
  currency?: string;
  isArchived?: boolean;
  perAnnuityStartAge?: number | null;
  perAnnuityType?: string | null;
  perContributionDeductibility?: PortfolioPerContributionDeductibility | null;
  perDeductedContributionShareBps?: number | null;
  taxExitMode?: PortfolioTaxExitMode | null;
}) {
  const taxExitMode =
    input.taxExitMode === undefined ? null : input.taxExitMode;
  const perContributionDeductibility =
    input.perContributionDeductibility === undefined
      ? null
      : input.perContributionDeductibility;
  const persistedTaxExitMode = normalizeTestTaxExitMode(taxExitMode);
  const persistedPerContributionDeductibility =
    normalizeTestPerContributionDeductibility(perContributionDeductibility);

  const result = await pool.query(
    `INSERT INTO "PortfolioAccount" ("id", "profileId", "name", "kind", "institution", "openedAt", "currency", "isArchived", "taxExitMode", "perContributionDeductibility", "perDeductedContributionShareBps", "perAnnuityType", "perAnnuityStartAge", "createdAt", "updatedAt")
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, NOW(), NOW())
     RETURNING "id", "name", "kind", "institution", "openedAt", "currency", "isArchived", "taxExitMode", "perContributionDeductibility", "perDeductedContributionShareBps", "perAnnuityType", "perAnnuityStartAge", "createdAt", "updatedAt"`,
    [
      randomUUID(),
      input.profileId,
      input.name,
      input.kind,
      input.institution ?? null,
      input.openedAt ?? DEFAULT_PORTFOLIO_ACCOUNT_OPENED_AT,
      input.currency ?? DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY,
      input.isArchived ?? false,
      persistedTaxExitMode,
      persistedPerContributionDeductibility,
      input.perDeductedContributionShareBps ?? null,
      input.perAnnuityType ?? null,
      input.perAnnuityStartAge ?? null,
    ],
  );

  return result.rows[0] as PortfolioAccountSummary;
}

function normalizeTestTaxExitMode(taxExitMode: PortfolioTaxExitMode | null) {
  return taxExitMode &&
    Object.values(PORTFOLIO_TAX_EXIT_MODES).includes(taxExitMode)
    ? taxExitMode
    : null;
}

function normalizeTestPerContributionDeductibility(
  perContributionDeductibility: PortfolioPerContributionDeductibility | null,
) {
  return perContributionDeductibility &&
    Object.values(PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES).includes(
      perContributionDeductibility,
    )
    ? perContributionDeductibility
    : null;
}

/**
 * Updates persisted fiscal assumptions for one portfolio account in E2E tests.
 */
export async function updatePortfolioAccountTaxAssumptions(input: {
  accountId: string;
  perAnnuityStartAge?: number | null;
  perAnnuityType?: string | null;
  perContributionDeductibility?: PortfolioPerContributionDeductibility | null;
  perDeductedContributionShareBps?: number | null;
  taxExitMode?: PortfolioTaxExitMode | null;
}) {
  await pool.query(
    `UPDATE "PortfolioAccount"
     SET "taxExitMode" = $2,
         "perContributionDeductibility" = $3,
         "perDeductedContributionShareBps" = $4,
         "perAnnuityType" = $5,
         "perAnnuityStartAge" = $6,
         "updatedAt" = NOW()
     WHERE "id" = $1`,
    [
      input.accountId,
      input.taxExitMode ?? null,
      input.perContributionDeductibility ?? null,
      input.perDeductedContributionShareBps ?? null,
      input.perAnnuityType ?? null,
      input.perAnnuityStartAge ?? null,
    ],
  );
  await resetTestPortfolioCacheState();
}

/**
 * Updates persisted profile tax settings for E2E tests.
 */
export async function updateProfileTaxHouseholdStatus(input: {
  profileId: string;
  taxHouseholdStatus: TaxHouseholdStatus | null;
}) {
  await pool.query(
    `UPDATE "Profile"
     SET "taxHouseholdStatus" = $2, "updatedAt" = NOW()
     WHERE "id" = $1`,
    [input.profileId, input.taxHouseholdStatus],
  );
  await resetTestPortfolioCacheState();
}

/**
 * Updates persisted profile tax settings for E2E tests.
 */
export async function updateProfileTaxSettings(input: {
  profileId: string;
  taxCapitalLossCarryforwardAmount?: string | null;
  taxCapitalLossCarryforwardTaxYear?: number | null;
  taxHouseholdStatus?: TaxHouseholdStatus | null;
  taxMarginalIncomeRate?: TaxMarginalIncomeRate | null;
}) {
  await pool.query(
    `UPDATE "Profile"
     SET "taxHouseholdStatus" = COALESCE($2::"TaxHouseholdStatus", "taxHouseholdStatus"),
         "taxMarginalIncomeRate" = COALESCE($3::"TaxMarginalIncomeRate", "taxMarginalIncomeRate"),
         "taxCapitalLossCarryforwardAmount" = COALESCE($4::numeric, "taxCapitalLossCarryforwardAmount"),
         "taxCapitalLossCarryforwardTaxYear" = COALESCE($5::integer, "taxCapitalLossCarryforwardTaxYear"),
         "updatedAt" = NOW()
     WHERE "id" = $1`,
    [
      input.profileId,
      input.taxHouseholdStatus ?? null,
      input.taxMarginalIncomeRate ?? null,
      input.taxCapitalLossCarryforwardAmount ?? null,
      input.taxCapitalLossCarryforwardTaxYear ?? null,
    ],
  );
  await resetTestPortfolioCacheState();
}

/**
 * Reads the owning profile for a portfolio account fixture.
 *
 * @param accountId Portfolio account identifier.
 * @returns The owner profile id, or null when the account does not exist.
 */
export async function findPortfolioAccountProfileId(accountId: string) {
  const result = await pool.query(
    `SELECT "profileId" FROM "PortfolioAccount" WHERE "id" = $1 LIMIT 1`,
    [accountId],
  );

  return (result.rows[0]?.profileId as string | undefined) ?? null;
}

type TaxImportFixtureKind =
  | 'brokerage'
  | 'crypto'
  | 'employeeSavings'
  | 'lifeInsurance';

type ParsedTaxImportRow = {
  errorMessage?: string | null;
  normalizedData?: Record<string, unknown> | null;
  rawData: Record<string, unknown>;
  rowIndex: number;
  status?: string;
};

/**
 * Stages a fiscal import batch through test database fixtures.
 *
 * @param input Account scope, source metadata, parser kind, and CSV text.
 * @returns Created import batch id.
 */
export async function stagePortfolioTaxImportCsvFixture(input: {
  accountId: string;
  fileName: string | null;
  kind: TaxImportFixtureKind;
  text: string;
}) {
  const profileId = await findPortfolioAccountProfileId(input.accountId);

  if (!profileId) {
    throw new Error(
      `Unable to stage import for unknown account ${input.accountId}`,
    );
  }

  const rows = await validateTaxImportFixtureRows({
    accountId: input.accountId,
    profileId,
    rows: parseTaxImportFixtureRows(input.kind, input.text),
  });
  const batchId = randomUUID();

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      `INSERT INTO "PortfolioTaxImportBatch" ("id", "profileId", "portfolioAccountId", "kind", "status", "fileName", "rowCount", "metadata", "createdAt", "updatedAt")
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, NOW(), NOW())`,
      [
        batchId,
        profileId,
        input.accountId,
        getTaxImportFixtureKind(input.kind),
        PORTFOLIO_TAX_IMPORT_STATUSES.staged,
        input.fileName,
        rows.length,
        JSON.stringify({ parser: `${getTaxImportFixtureKind(input.kind)}_V1` }),
      ],
    );

    for (const row of rows) {
      await client.query(
        `INSERT INTO "PortfolioTaxImportRow" ("id", "batchId", "rowIndex", "status", "rawData", "normalizedData", "errorMessage", "createdAt", "updatedAt")
         VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7, NOW(), NOW())`,
        [
          randomUUID(),
          batchId,
          row.rowIndex,
          row.status ?? PORTFOLIO_TAX_IMPORT_ROW_STATUSES.pending,
          JSON.stringify(row.rawData),
          row.normalizedData ? JSON.stringify(row.normalizedData) : null,
          row.errorMessage ?? null,
        ],
      );
    }

    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }

  return { id: batchId };
}

/**
 * Applies all ready rows from a staged fiscal import batch fixture.
 *
 * @param batchId Import batch identifier.
 * @returns Number of applied rows.
 */
export async function applyPortfolioTaxImportBatchFixture(batchId: string) {
  const batchResult = await pool.query(
    `SELECT "profileId", "portfolioAccountId"
     FROM "PortfolioTaxImportBatch"
     WHERE "id" = $1 AND "status" = $2
     LIMIT 1`,
    [batchId, PORTFOLIO_TAX_IMPORT_STATUSES.staged],
  );
  const batch = batchResult.rows[0] as
    | { portfolioAccountId: string | null; profileId: string }
    | undefined;

  if (!batch?.portfolioAccountId) {
    return 0;
  }

  const rowsResult = await pool.query(
    `SELECT "id", "normalizedData"
     FROM "PortfolioTaxImportRow"
     WHERE "batchId" = $1 AND "status" = $2
     ORDER BY "rowIndex" ASC`,
    [batchId, PORTFOLIO_TAX_IMPORT_ROW_STATUSES.ready],
  );

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    for (const row of rowsResult.rows) {
      const data = row.normalizedData as Record<string, unknown>;
      const portfolioPositionId = await resolveFixturePositionId({
        accountId: batch.portfolioAccountId,
        positionLabel: getOptionalFixtureString(data.positionLabel),
        profileId: batch.profileId,
      });

      await client.query(
        `INSERT INTO "PortfolioTaxLot" ("id", "portfolioAccountId", "portfolioPositionId", "kind", "productType", "taxRegime", "amount", "taxableProductAmount", "costBasisAmount", "socialContributionsPaidAmount", "quantity", "unitPrice", "feeAmount", "acquiredAt", "availableAt", "notes", "metadata", "createdAt", "updatedAt")
         VALUES ($1, $2, $3, $4, $5, COALESCE($6::"PortfolioTaxLotRegime", 'UNKNOWN'), $7, $8, $9, $10, $11, $12, $13, $14::date, $15::date, $16, $17::jsonb, NOW(), NOW())`,
        [
          randomUUID(),
          batch.portfolioAccountId,
          portfolioPositionId === 'UNMATCHED' ? null : portfolioPositionId,
          data.kind,
          data.productType ?? null,
          data.taxRegime ?? 'UNKNOWN',
          getOptionalFixtureString(data.amount),
          getOptionalFixtureString(data.taxableProductAmount),
          getOptionalFixtureString(data.costBasisAmount),
          getOptionalFixtureString(data.socialContributionsPaidAmount),
          getOptionalFixtureString(data.quantity),
          getOptionalFixtureString(data.unitPrice),
          getOptionalFixtureString(data.feeAmount),
          data.acquiredAt,
          data.availableAt ?? null,
          data.notes ?? null,
          data.metadata ? JSON.stringify(data.metadata) : null,
        ],
      );

      await client.query(
        `UPDATE "PortfolioTaxImportRow"
         SET "status" = $2, "updatedAt" = NOW()
         WHERE "id" = $1`,
        [row.id, PORTFOLIO_TAX_IMPORT_ROW_STATUSES.applied],
      );
    }

    await client.query(
      `UPDATE "PortfolioTaxImportBatch"
       SET "status" = $2, "updatedAt" = NOW()
       WHERE "id" = $1`,
      [batchId, PORTFOLIO_TAX_IMPORT_STATUSES.applied],
    );

    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }

  return rowsResult.rowCount ?? 0;
}

/**
 * Inserts one position shell for the requested account.
 */
export async function seedPortfolioPosition(input: {
  accountId: string;
  assetType: PortfolioPositionAssetType;
  isArchived?: boolean;
  isin?: string;
  label: string;
  symbol?: string;
}) {
  const result = await pool.query(
    `INSERT INTO "PortfolioPosition" ("id", "portfolioAccountId", "label", "symbol", "isin", "assetType", "isArchived", "createdAt", "updatedAt")
     VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
     RETURNING "id", "label", "symbol", "isin", "assetType", "isArchived", "createdAt", "updatedAt"`,
    [
      randomUUID(),
      input.accountId,
      input.label,
      input.symbol ?? null,
      input.isin ?? null,
      input.assetType,
      input.isArchived ?? false,
    ],
  );

  return result.rows[0] as PortfolioPositionSummary;
}

/**
 * Inserts one tax lot for fiscal-history integration and E2E fixtures.
 */
export async function seedPortfolioTaxLot(input: {
  accountId: string;
  acquiredAt: Date;
  amount?: string | null;
  availableAt?: Date | null;
  costBasisAmount?: string | null;
  disposedAt?: Date | null;
  feeAmount?: string | null;
  kind: PortfolioTaxLotKind;
  positionId?: string | null;
  productType?: PortfolioTaxLotProductType | null;
  quantity?: string | null;
  socialContributionsPaidAmount?: string | null;
  taxableProductAmount?: string | null;
  taxRegime?: PortfolioTaxLotRegime | null;
  unitPrice?: string | null;
}) {
  const optionalValue = <T>(value: T | null | undefined) => value ?? null;
  const result = await pool.query(
    `INSERT INTO "PortfolioTaxLot" ("id", "portfolioAccountId", "portfolioPositionId", "kind", "productType", "taxRegime", "amount", "taxableProductAmount", "costBasisAmount", "socialContributionsPaidAmount", "quantity", "unitPrice", "feeAmount", "acquiredAt", "availableAt", "disposedAt", "createdAt", "updatedAt")
     VALUES ($1, $2, $3, $4, $5, COALESCE($6::"PortfolioTaxLotRegime", 'UNKNOWN'), $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, NOW(), NOW())
     RETURNING "id", "portfolioAccountId", "portfolioPositionId", "kind", "productType", "taxRegime", "amount", "taxableProductAmount", "costBasisAmount", "socialContributionsPaidAmount", "quantity", "unitPrice", "feeAmount", "acquiredAt", "availableAt", "disposedAt", "createdAt", "updatedAt"`,
    [
      randomUUID(),
      input.accountId,
      optionalValue(input.positionId),
      input.kind,
      optionalValue(input.productType),
      optionalValue(input.taxRegime),
      optionalValue(input.amount),
      optionalValue(input.taxableProductAmount),
      optionalValue(input.costBasisAmount),
      optionalValue(input.socialContributionsPaidAmount),
      optionalValue(input.quantity),
      optionalValue(input.unitPrice),
      optionalValue(input.feeAmount),
      input.acquiredAt,
      optionalValue(input.availableAt),
      optionalValue(input.disposedAt),
    ],
  );

  return result.rows[0] as Record<string, unknown>;
}

function parseTaxImportFixtureRows(
  kind: TaxImportFixtureKind,
  text: string,
): ParsedTaxImportRow[] {
  if (kind === 'crypto') {
    return parseCryptoTaxImportCsv({ text }) as ParsedTaxImportRow[];
  }

  if (kind === 'brokerage') {
    return parseBrokerageTaxImportCsv({ text }) as ParsedTaxImportRow[];
  }

  if (kind === 'lifeInsurance') {
    return parseLifeInsuranceTaxImportCsv({ text }) as ParsedTaxImportRow[];
  }

  return parseEmployeeSavingsTaxImportCsv({ text }) as ParsedTaxImportRow[];
}

function getTaxImportFixtureKind(kind: TaxImportFixtureKind) {
  if (kind === 'crypto') {
    return PORTFOLIO_TAX_IMPORT_KINDS.cryptoCsv;
  }

  if (kind === 'brokerage') {
    return PORTFOLIO_TAX_IMPORT_KINDS.brokerageCsv;
  }

  if (kind === 'lifeInsurance') {
    return PORTFOLIO_TAX_IMPORT_KINDS.lifeInsuranceCsv;
  }

  return PORTFOLIO_TAX_IMPORT_KINDS.employeeSavingsCsv;
}

async function validateTaxImportFixtureRows(input: {
  accountId: string;
  profileId: string;
  rows: ParsedTaxImportRow[];
}) {
  const validatedRows: ParsedTaxImportRow[] = [];

  for (const row of input.rows) {
    if (row.status !== PORTFOLIO_TAX_IMPORT_ROW_STATUSES.ready) {
      validatedRows.push(row);
      continue;
    }

    const normalizedData = row.normalizedData;
    const errorMessage = normalizedData
      ? await getTaxImportFixtureErrorMessage({
          accountId: input.accountId,
          data: normalizedData,
          profileId: input.profileId,
        })
      : 'Donnée normalisée invalide.';

    validatedRows.push(
      errorMessage
        ? {
            ...row,
            errorMessage,
            status: PORTFOLIO_TAX_IMPORT_ROW_STATUSES.error,
          }
        : row,
    );
  }

  return validatedRows;
}

async function getTaxImportFixtureErrorMessage(input: {
  accountId: string;
  data: Record<string, unknown>;
  profileId: string;
}) {
  const validationError =
    getBasicTaxImportFixtureError(input.data) ??
    getTaxLotKindSpecificFixtureError(input.data) ??
    getCryptoDisposalFixtureError(input.data);

  if (validationError) {
    return validationError;
  }

  const portfolioPositionId = await resolveFixturePositionId({
    accountId: input.accountId,
    positionLabel: getOptionalFixtureString(input.data.positionLabel),
    profileId: input.profileId,
  });

  if (portfolioPositionId === 'UNMATCHED') {
    return 'Position introuvable : corrigez le libellé de position dans le CSV ou laissez la colonne vide.';
  }

  const duplicateExists = await findDuplicateFixtureTaxLot({
    accountId: input.accountId,
    data: input.data,
    portfolioPositionId,
    profileId: input.profileId,
  });

  return duplicateExists
    ? 'Donnée fiscale déjà présente : ignorez cette ligne ou corrigez le CSV.'
    : null;
}

function getBasicTaxImportFixtureError(data: Record<string, unknown>) {
  const amount = getOptionalFixtureString(data.amount);
  const quantity = getOptionalFixtureString(data.quantity);
  const unitPrice = getOptionalFixtureString(data.unitPrice);
  const costBasisAmount = getOptionalFixtureString(data.costBasisAmount);

  if (!amount || Number(amount) <= 0) {
    return 'Donnée fiscale invalide : renseignez un montant strictement positif.';
  }

  if (quantity && Number(quantity) <= 0) {
    return 'Donnée fiscale invalide : la quantité doit être strictement positive.';
  }

  if (unitPrice && Number(unitPrice) <= 0) {
    return 'Donnée fiscale invalide : le prix unitaire doit être strictement positif.';
  }

  return costBasisAmount && Number(costBasisAmount) <= 0
    ? 'Donnée fiscale invalide : le prix de revient doit être strictement positif.'
    : null;
}

function getTaxLotKindSpecificFixtureError(data: Record<string, unknown>) {
  const costBasisAmount = getOptionalFixtureString(data.costBasisAmount);

  if (
    data.kind === PORTFOLIO_TAX_LOT_KINDS.securityDisposal &&
    !costBasisAmount
  ) {
    return 'Cession CTO invalide : renseignez le prix de revient cédé pour appliquer cette ligne.';
  }

  if (
    data.kind === PORTFOLIO_TAX_LOT_KINDS.employeeSavingsPayment &&
    (!data.availableAt || data.taxRegime !== 'EMPLOYEE_SAVINGS_LOCKED')
  ) {
    return 'Versement épargne salariale invalide : date de disponibilité requise.';
  }

  return null;
}

function getCryptoDisposalFixtureError(data: Record<string, unknown>) {
  if (data.kind !== PORTFOLIO_TAX_LOT_KINDS.cryptoDisposal) {
    return null;
  }

  const cryptoDisposal = getFixtureObject(data.metadata)?.cryptoDisposal;
  const cryptoDisposalData = getFixtureObject(cryptoDisposal);

  return getCryptoDisposalImportValidationError({
    disposalFeeCents: moneyFixtureStringToCents(data.feeAmount) ?? 0,
    disposalProceedsCents: moneyFixtureStringToCents(data.amount) ?? -1,
    globalAcquisitionCostCents:
      moneyFixtureStringToCents(
        cryptoDisposalData?.globalAcquisitionCostAmount,
      ) ?? 0,
    globalPortfolioValueBeforeDisposalCents:
      moneyFixtureStringToCents(
        cryptoDisposalData?.globalPortfolioValueBeforeDisposalAmount,
      ) ?? -1,
  });
}

async function resolveFixturePositionId(input: {
  accountId: string;
  positionLabel: string | null;
  profileId: string;
}) {
  if (!input.positionLabel) {
    return null;
  }

  const result = await pool.query(
    `SELECT "PortfolioPosition"."id"
     FROM "PortfolioPosition"
     INNER JOIN "PortfolioAccount"
       ON "PortfolioAccount"."id" = "PortfolioPosition"."portfolioAccountId"
     WHERE "PortfolioPosition"."portfolioAccountId" = $1
       AND "PortfolioAccount"."profileId" = $2
       AND "PortfolioPosition"."label" = $3
       AND "PortfolioPosition"."isArchived" = FALSE
       AND "PortfolioAccount"."isArchived" = FALSE
     LIMIT 1`,
    [input.accountId, input.profileId, input.positionLabel],
  );

  return (result.rows[0]?.id as string | undefined) ?? 'UNMATCHED';
}

async function findDuplicateFixtureTaxLot(input: {
  accountId: string;
  data: Record<string, unknown>;
  portfolioPositionId: string | null;
  profileId: string;
}) {
  const result = await pool.query(
    `SELECT "PortfolioTaxLot"."id"
     FROM "PortfolioTaxLot"
     INNER JOIN "PortfolioAccount"
       ON "PortfolioAccount"."id" = "PortfolioTaxLot"."portfolioAccountId"
     WHERE "PortfolioTaxLot"."portfolioAccountId" = $1
       AND "PortfolioAccount"."profileId" = $2
       AND "PortfolioAccount"."isArchived" = FALSE
       AND "PortfolioTaxLot"."kind" = $3
       AND "PortfolioTaxLot"."acquiredAt" = $4::date
       AND "PortfolioTaxLot"."amount" IS NOT DISTINCT FROM $5::numeric
       AND "PortfolioTaxLot"."costBasisAmount" IS NOT DISTINCT FROM $6::numeric
       AND "PortfolioTaxLot"."feeAmount" IS NOT DISTINCT FROM $7::numeric
       AND "PortfolioTaxLot"."portfolioPositionId" IS NOT DISTINCT FROM $8
       AND "PortfolioTaxLot"."productType" IS NOT DISTINCT FROM $9
       AND "PortfolioTaxLot"."quantity" IS NOT DISTINCT FROM $10::numeric
       AND "PortfolioTaxLot"."taxRegime" IS NOT DISTINCT FROM $11
       AND "PortfolioTaxLot"."unitPrice" IS NOT DISTINCT FROM $12::numeric
     LIMIT 1`,
    [
      input.accountId,
      input.profileId,
      input.data.kind,
      input.data.acquiredAt,
      getOptionalFixtureString(input.data.amount),
      getOptionalFixtureString(input.data.costBasisAmount),
      getOptionalFixtureString(input.data.feeAmount),
      input.portfolioPositionId,
      input.data.productType ?? null,
      getOptionalFixtureString(input.data.quantity),
      input.data.taxRegime ?? 'UNKNOWN',
      getOptionalFixtureString(input.data.unitPrice),
    ],
  );

  return Boolean(result.rows[0]);
}

function getOptionalFixtureString(value: unknown) {
  return typeof value === 'string' && value ? value : null;
}

function getFixtureObject(value: unknown) {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function moneyFixtureStringToCents(value: unknown) {
  const money = getOptionalFixtureString(value);

  return money ? Math.round(Number(money) * 100) : null;
}

/**
 * Counts persisted positions still attached to one portfolio account.
 */
export async function countPortfolioPositionsForAccount(accountId: string) {
  const result = await pool.query(
    `SELECT COUNT(*)::int AS "count"
     FROM "PortfolioPosition"
     WHERE "portfolioAccountId" = $1`,
    [accountId],
  );

  return Number(result.rows[0]?.count ?? 0);
}

/**
 * Counts persisted transactions still attached to one portfolio account.
 */
export async function countPortfolioTransactionsForAccount(accountId: string) {
  const result = await pool.query(
    `SELECT COUNT(*)::int AS "count"
     FROM "PortfolioTransaction"
     WHERE "portfolioAccountId" = $1`,
    [accountId],
  );

  return Number(result.rows[0]?.count ?? 0);
}

/**
 * Inserts one account transaction for the requested account.
 */
export async function seedPortfolioTransaction(input: {
  accountId: string;
  amount: string;
  assetIsin?: string;
  assetLabel?: string;
  assetSymbol?: string;
  assetType?: PortfolioPositionAssetType;
  description?: string;
  executedAt: Date;
  feeAmount?: string;
  kind: PortfolioTransactionKind;
  portfolioPositionId?: string;
  transactionGroupId?: string;
  currency?: string;
  quantity?: string;
  unitPrice?: string;
}) {
  const result = await pool.query(
    `INSERT INTO "PortfolioTransaction" ("id", "portfolioAccountId", "portfolioPositionId", "transactionGroupId", "kind", "amount", "currency", "description", "assetType", "assetLabel", "assetSymbol", "assetIsin", "quantity", "unitPrice", "feeAmount", "executedAt", "createdAt", "updatedAt")
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, NOW(), NOW())
     RETURNING "id", "portfolioPositionId", "transactionGroupId", "kind", "amount", "currency", "description", "assetType", "assetLabel", "assetSymbol", "assetIsin", "quantity", "unitPrice", "feeAmount", "executedAt", "createdAt", "updatedAt"`,
    [
      randomUUID(),
      input.accountId,
      input.portfolioPositionId ?? null,
      input.transactionGroupId ?? null,
      input.kind,
      input.amount,
      input.currency ?? DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY,
      input.description ?? null,
      input.assetType ?? null,
      input.assetLabel ?? null,
      input.assetSymbol ?? null,
      input.assetIsin ?? null,
      input.quantity ?? null,
      input.unitPrice ?? null,
      input.feeAmount ?? null,
      input.executedAt,
    ],
  );

  return mapPortfolioTransactionRow(
    result.rows[0] as Record<string, unknown>,
  ) as PortfolioTransactionSummary;
}

/**
 * Inserts one valuation snapshot for the requested position.
 */
export async function seedPortfolioValuationSnapshot(input: {
  positionId: string;
  source?: PortfolioValuationSource;
  valuedAt: Date;
  value: string;
}) {
  const result = await pool.query(
    `INSERT INTO "PortfolioValuationSnapshot" ("id", "portfolioPositionId", "source", "value", "valuedAt", "createdAt", "updatedAt")
     VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
     RETURNING
       "PortfolioValuationSnapshot"."id",
       "PortfolioValuationSnapshot"."portfolioPositionId",
       "PortfolioValuationSnapshot"."source",
       "PortfolioValuationSnapshot"."value",
       "PortfolioValuationSnapshot"."valuedAt",
       "PortfolioValuationSnapshot"."createdAt",
       "PortfolioValuationSnapshot"."updatedAt"`,
    [
      randomUUID(),
      input.positionId,
      input.source ?? 'MANUAL',
      input.value,
      input.valuedAt,
    ],
  );

  const positionResult = await pool.query(
    `SELECT "label" AS "positionLabel", "symbol" AS "positionSymbol", "assetType" AS "positionAssetType"
     FROM "PortfolioPosition"
     WHERE "id" = $1
     LIMIT 1`,
    [input.positionId],
  );

  return mapPortfolioValuationSnapshotRow({
    ...(result.rows[0] as Record<string, unknown>),
    ...(positionResult.rows[0] as Record<string, unknown>),
  }) as PortfolioValuationSnapshotSummary;
}

/**
 * Counts valuation snapshots attached to one position in E2E fixtures.
 *
 * @param positionId Portfolio position identifier.
 * @returns Number of valuation snapshots currently persisted.
 */
export async function countPortfolioValuationSnapshotsForPosition(
  positionId: string,
) {
  const result = await pool.query(
    `SELECT COUNT(*)::int AS "count"
     FROM "PortfolioValuationSnapshot"
     WHERE "portfolioPositionId" = $1`,
    [positionId],
  );

  return Number(result.rows[0]?.count ?? 0);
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

function normalizeDecimalString(value: unknown) {
  return String(value).replace(/(?:\.0+|(\.\d*?[1-9])0+)$/, '$1');
}

async function assertTestTransactionLedgerCanAcceptInput(
  client: PoolClient,
  input: {
    amount: string;
    kind: PortfolioTransactionKind;
    portfolioAccountId: string;
    portfolioPositionId: string | null;
    quantity: string | null;
  },
) {
  if (
    !isPositionDecreasingTestTransactionKind(input.kind) ||
    !input.portfolioPositionId
  ) {
    return;
  }

  const result = await client.query(
    `SELECT "kind", "amount", "quantity"
     FROM "PortfolioTransaction"
     WHERE "portfolioAccountId" = $1
       AND "portfolioPositionId" = $2`,
    [input.portfolioAccountId, input.portfolioPositionId],
  );
  const scale = input.quantity ? 8 : 2;
  const currentHolding = result.rows.reduce((total, row) => {
    if (
      row.kind !== PORTFOLIO_TRANSACTION_KINDS.positionOpening &&
      row.kind !== PORTFOLIO_TRANSACTION_KINDS.buy &&
      row.kind !== PORTFOLIO_TRANSACTION_KINDS.sell &&
      row.kind !== PORTFOLIO_TRANSACTION_KINDS.arbitrageIn &&
      row.kind !== PORTFOLIO_TRANSACTION_KINDS.arbitrageOut
    ) {
      return total;
    }

    const rawValue = input.quantity ? row.quantity : row.amount;
    const movement = scaledDecimalToBigInt(String(rawValue ?? '0'), scale);

    return isPositionDecreasingTestTransactionKind(row.kind)
      ? total - movement
      : total + movement;
  }, BigInt(0));
  const sellValue = scaledDecimalToBigInt(
    input.quantity ?? input.amount,
    scale,
  );

  if (sellValue > currentHolding) {
    throw new PortfolioTransactionPersistenceError(
      CREATE_PORTFOLIO_TRANSACTION_ERRORS.sellExceedsHolding,
    );
  }
}

function isPositionDecreasingTestTransactionKind(
  kind: PortfolioTransactionKind,
) {
  return (
    kind === PORTFOLIO_TRANSACTION_KINDS.sell ||
    kind === PORTFOLIO_TRANSACTION_KINDS.arbitrageOut
  );
}

function scaledDecimalToBigInt(value: string, scale: number) {
  const [integerPart = '0', decimalPart = ''] = value.split('.');
  const normalizedDecimal = decimalPart.padEnd(scale, '0').slice(0, scale);

  return BigInt(`${integerPart}${normalizedDecimal}`);
}

function mapPortfolioTransactionRow(row: Record<string, unknown>) {
  return {
    ...row,
    amount: normalizeDecimalString(row.amount),
    feeAmount: row.feeAmount ? normalizeDecimalString(row.feeAmount) : null,
    quantity: row.quantity ? normalizeDecimalString(row.quantity) : null,
    unitPrice: row.unitPrice ? normalizeDecimalString(row.unitPrice) : null,
  };
}

function mapPortfolioValuationSnapshotRow(row: Record<string, unknown>) {
  return {
    id: row.id as string,
    portfolioPositionId: row.portfolioPositionId as string,
    source: row.source as PortfolioValuationSource,
    value: normalizeDecimalString(row.value),
    valuedAt: row.valuedAt as Date,
    createdAt: row.createdAt as Date,
    updatedAt: row.updatedAt as Date,
    positionLabel: row.positionLabel as string,
    positionSymbol: (row.positionSymbol as string | null | undefined) ?? null,
    positionAssetType: row.positionAssetType as PortfolioPositionAssetType,
  };
}
