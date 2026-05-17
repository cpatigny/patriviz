#!/usr/bin/env node

/**
 * @fileoverview Runs EXPLAIN ANALYZE for representative heavy portfolio
 * dashboard and account-detail queries.
 */

import devPortfolioDb from './dev-portfolio-db.js';
import {
  formatMilliseconds,
  getCliOption,
  getPositiveIntegerOption,
  isMainModule,
  resolvePerfTargetUser,
} from './perf-script-helpers.mjs';

const { createDevDatabasePool, hasHelpFlag } = devPortfolioDb;

const DEFAULT_TRANSACTION_PAGE_SIZE = 10;
const DEFAULT_VALUATION_GROUPS_PAGE_SIZE = 3;
const DEFAULT_IMPORT_BATCH_PAGE_SIZE = 5;
const DEFAULT_IMPORT_ROW_PREVIEW_SIZE = 25;
const DEFAULT_WARN_MS = 100;

const HEAVY_PORTFOLIO_EXPLAIN_COVERAGE = {
  dashboard_active_accounts: 'Dashboard active account shell loading.',
  dashboard_transaction_aggregates:
    'Dashboard cash, contribution, income, and fee KPI aggregates.',
  dashboard_latest_position_valuations:
    'Dashboard current valuation and allocation summaries.',
  dashboard_calculation_transactions:
    'Dashboard timeline, annual performance, and tax calculation ledgers.',
  dashboard_calculation_valuations:
    'Dashboard wealth timeline and historical valuation calculations.',
  account_transaction_page: 'Account transaction history pagination.',
  account_valuation_group_dates: 'Account valuation date-group pagination.',
  account_valuation_group_rows: 'Account valuation rows for visible groups.',
  account_tax_import_batches: 'Account fiscal import history batch pagination.',
  account_tax_import_row_status_counts:
    'Account fiscal import expanded-batch row status counts.',
};

if (isMainModule(import.meta.url)) {
  void main(process.argv.slice(2)).catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}

/**
 * Returns the explain query names covered by the heavy portfolio script.
 *
 * @returns {string[]} Stable query names.
 */
export function listHeavyPortfolioExplainQueryNames() {
  return Object.keys(HEAVY_PORTFOLIO_EXPLAIN_COVERAGE);
}

/**
 * Documents which runtime dashboard/account concern each heavy EXPLAIN query
 * protects. Keep this map aligned when repository SQL changes.
 *
 * @returns Query-name to runtime-concern mapping.
 */
export function getHeavyPortfolioExplainCoverage() {
  return { ...HEAVY_PORTFOLIO_EXPLAIN_COVERAGE };
}

/**
 * Returns raw heavy EXPLAIN query descriptors for unit coverage and execution.
 *
 * @param {Parameters<typeof buildExplainQueries>[0]} input Query inputs.
 * @returns Raw query descriptors.
 */
export function listHeavyPortfolioExplainQueriesForTest(input) {
  return buildExplainQueries(input);
}

async function main(argv) {
  if (hasHelpFlag(argv)) {
    printUsage();
    return;
  }

  const warnMs = getPositiveIntegerOption(argv, 'warn-ms', DEFAULT_WARN_MS);
  const pool = createDevDatabasePool();
  const client = await pool.connect();

  try {
    const target = await resolvePerfTargetUser(client, argv);
    const account = await resolveHeavyAccount(client, target.profileId, argv);

    if (!account) {
      throw new Error('No active portfolio account found for this profile.');
    }

    const queryInputs = {
      accountId: account.accountId,
      importBatchPageSize: DEFAULT_IMPORT_BATCH_PAGE_SIZE,
      importRowPreviewSize: DEFAULT_IMPORT_ROW_PREVIEW_SIZE,
      profileId: target.profileId,
      transactionPageSize: DEFAULT_TRANSACTION_PAGE_SIZE,
      valuationGroupPageSize: DEFAULT_VALUATION_GROUPS_PAGE_SIZE,
    };
    const queries = buildExplainQueries(queryInputs);
    const results = [];

    for (const query of queries) {
      results.push(await explainQuery(client, query));
    }

    printExplainSummary({
      accountId: account.accountId,
      email: target.email,
      profileId: target.profileId,
      results,
      warnMs,
    });

    if (results.some((result) => result.failed)) {
      process.exitCode = 1;
    }
  } finally {
    client.release();
    await pool.end();
  }
}

function buildExplainQueries(input) {
  return [
    {
      name: 'dashboard_active_accounts',
      params: [input.profileId],
      sql: `SELECT "id", "name", "kind", "institution", "openedAt", "currency", "isArchived", "createdAt", "updatedAt"
            FROM "PortfolioAccount"
            WHERE "profileId" = $1
              AND "isArchived" = false
            ORDER BY "createdAt" ASC`,
    },
    {
      name: 'dashboard_transaction_aggregates',
      params: [input.profileId],
      sql: `SELECT
              account."id" AS "accountId",
              COALESCE(SUM(
                CASE
                  WHEN tx."kind" IN ('CASH_DEPOSIT', 'SELL', 'ARBITRAGE_IN', 'DIVIDEND')
                    THEN tx."amount"
                  WHEN tx."kind" IN ('CASH_WITHDRAWAL', 'BUY', 'ARBITRAGE_OUT', 'FEE')
                    THEN -tx."amount"
                  ELSE 0
                END
              ), 0) AS "cashBalance",
              COALESCE(SUM(CASE WHEN tx."kind" = 'DIVIDEND' THEN tx."amount" ELSE 0 END), 0) AS "incomeTotal",
              COALESCE(SUM(CASE WHEN tx."kind" = 'FEE' THEN tx."amount" + COALESCE(tx."feeAmount", 0) ELSE COALESCE(tx."feeAmount", 0) END), 0) AS "feesTotal",
              COALESCE(SUM(CASE WHEN tx."kind" = 'CASH_DEPOSIT' THEN tx."amount" WHEN tx."kind" = 'CASH_WITHDRAWAL' THEN -tx."amount" ELSE 0 END), 0) AS "netCashContributions"
            FROM "PortfolioAccount" account
            LEFT JOIN "PortfolioTransaction" tx
              ON tx."portfolioAccountId" = account."id"
            WHERE account."profileId" = $1
              AND account."isArchived" = false
            GROUP BY account."id"`,
    },
    {
      name: 'dashboard_latest_position_valuations',
      params: [input.profileId],
      sql: `SELECT DISTINCT ON (snapshot."portfolioPositionId")
              snapshot."portfolioPositionId",
              snapshot."valuedAt",
              snapshot."value"
            FROM "PortfolioValuationSnapshot" snapshot
            INNER JOIN "PortfolioPosition" position
              ON position."id" = snapshot."portfolioPositionId"
            INNER JOIN "PortfolioAccount" account
              ON account."id" = position."portfolioAccountId"
            WHERE account."profileId" = $1
              AND account."isArchived" = false
              AND position."isArchived" = false
            ORDER BY
              snapshot."portfolioPositionId" ASC,
              snapshot."valuedAt" DESC,
              snapshot."createdAt" DESC,
              snapshot."id" DESC`,
    },
    {
      name: 'dashboard_calculation_transactions',
      params: [input.profileId],
      sql: `SELECT tx."id", tx."kind", tx."portfolioAccountId", tx."portfolioPositionId",
                   tx."amount", tx."assetType", tx."quantity", tx."feeAmount",
                   tx."executedAt", tx."createdAt"
            FROM "PortfolioTransaction" tx
            INNER JOIN "PortfolioAccount" account
              ON account."id" = tx."portfolioAccountId"
            WHERE account."profileId" = $1
              AND account."isArchived" = false
            ORDER BY tx."executedAt" DESC, tx."createdAt" DESC, tx."id" DESC`,
    },
    {
      name: 'dashboard_calculation_valuations',
      params: [input.profileId],
      sql: `SELECT snapshot."id", snapshot."value", snapshot."valuedAt",
                   snapshot."createdAt", snapshot."portfolioPositionId",
                   position."assetType", position."portfolioAccountId"
            FROM "PortfolioValuationSnapshot" snapshot
            INNER JOIN "PortfolioPosition" position
              ON position."id" = snapshot."portfolioPositionId"
            INNER JOIN "PortfolioAccount" account
              ON account."id" = position."portfolioAccountId"
            WHERE account."profileId" = $1
              AND account."isArchived" = false
            ORDER BY snapshot."valuedAt" DESC, snapshot."createdAt" DESC, snapshot."id" DESC`,
    },
    {
      name: 'account_transaction_page',
      params: [input.accountId, input.profileId, input.transactionPageSize],
      sql: `SELECT tx."id", tx."kind", tx."portfolioPositionId", tx."amount",
                   tx."currency", tx."description", tx."assetType", tx."assetLabel",
                   tx."assetSymbol", tx."assetIsin", tx."quantity", tx."unitPrice",
                   tx."feeAmount", tx."executedAt", tx."transactionGroupId",
                   tx."createdAt", tx."updatedAt"
            FROM "PortfolioTransaction" tx
            INNER JOIN "PortfolioAccount" account
              ON account."id" = tx."portfolioAccountId"
            WHERE tx."portfolioAccountId" = $1
              AND account."profileId" = $2
            ORDER BY tx."executedAt" DESC, tx."createdAt" DESC, tx."id" DESC
            LIMIT $3`,
    },
    {
      name: 'account_valuation_group_dates',
      params: [input.accountId, input.profileId, input.valuationGroupPageSize],
      sql: `SELECT DISTINCT snapshot."valuedAt"
            FROM "PortfolioValuationSnapshot" snapshot
            INNER JOIN "PortfolioPosition" position
              ON position."id" = snapshot."portfolioPositionId"
            INNER JOIN "PortfolioAccount" account
              ON account."id" = position."portfolioAccountId"
            WHERE position."portfolioAccountId" = $1
              AND account."profileId" = $2
            ORDER BY snapshot."valuedAt" DESC
            LIMIT $3`,
    },
    {
      name: 'account_valuation_group_rows',
      params: [input.accountId, input.profileId, input.valuationGroupPageSize],
      sql: `WITH page_dates AS (
              SELECT DISTINCT snapshot."valuedAt"
              FROM "PortfolioValuationSnapshot" snapshot
              INNER JOIN "PortfolioPosition" position
                ON position."id" = snapshot."portfolioPositionId"
              INNER JOIN "PortfolioAccount" account
                ON account."id" = position."portfolioAccountId"
              WHERE position."portfolioAccountId" = $1
                AND account."profileId" = $2
              ORDER BY snapshot."valuedAt" DESC
              LIMIT $3
            )
            SELECT snapshot."id", snapshot."portfolioPositionId", snapshot."source",
                   snapshot."value", snapshot."valuedAt", snapshot."createdAt",
                   snapshot."updatedAt", position."label", position."symbol",
                   position."assetType"
            FROM "PortfolioValuationSnapshot" snapshot
            INNER JOIN "PortfolioPosition" position
              ON position."id" = snapshot."portfolioPositionId"
            WHERE position."portfolioAccountId" = $1
              AND snapshot."valuedAt" IN (SELECT "valuedAt" FROM page_dates)
            ORDER BY snapshot."valuedAt" DESC, snapshot."createdAt" DESC, snapshot."id" DESC`,
    },
    {
      name: 'account_tax_import_batches',
      params: [
        input.accountId,
        input.profileId,
        input.importBatchPageSize,
        input.importRowPreviewSize,
      ],
      sql: `SELECT batch."id", batch."profileId", batch."portfolioAccountId",
                   batch."kind", batch."status", batch."fileName", batch."rowCount",
                   batch."createdAt", batch."updatedAt", row_preview."id" AS "rowId"
            FROM "PortfolioTaxImportBatch" batch
            INNER JOIN "PortfolioAccount" account
              ON account."id" = batch."portfolioAccountId"
            LEFT JOIN LATERAL (
              SELECT row."id"
              FROM "PortfolioTaxImportRow" row
              WHERE row."batchId" = batch."id"
              ORDER BY row."rowIndex" ASC
              LIMIT $4
            ) row_preview ON true
            WHERE batch."portfolioAccountId" = $1
              AND batch."profileId" = $2
              AND account."profileId" = $2
              AND account."isArchived" = false
            ORDER BY batch."createdAt" DESC
            LIMIT $3`,
    },
    {
      name: 'account_tax_import_row_status_counts',
      params: [input.accountId, input.profileId, input.importBatchPageSize],
      sql: `WITH page_batches AS (
              SELECT batch."id"
              FROM "PortfolioTaxImportBatch" batch
              INNER JOIN "PortfolioAccount" account
                ON account."id" = batch."portfolioAccountId"
              WHERE batch."portfolioAccountId" = $1
                AND batch."profileId" = $2
                AND account."profileId" = $2
                AND account."isArchived" = false
              ORDER BY batch."createdAt" DESC
              LIMIT $3
            )
            SELECT row."batchId", row."status", COUNT(*) AS "count"
            FROM "PortfolioTaxImportRow" row
            INNER JOIN "PortfolioTaxImportBatch" batch
              ON batch."id" = row."batchId"
            WHERE batch."profileId" = $2
              AND row."batchId" IN (SELECT "id" FROM page_batches)
            GROUP BY row."batchId", row."status"`,
    },
  ];
}

async function explainQuery(client, query) {
  try {
    const result = await client.query(
      `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) ${query.sql}`,
      query.params,
    );
    const planRoot = normalizeExplainPlan(result.rows[0]['QUERY PLAN']);
    const plan = planRoot[0];

    return {
      failed: false,
      name: query.name,
      planSummary: summarizePlan(plan.Plan),
      planningMs: Number(plan['Planning Time'] ?? 0),
      rows: Number(plan.Plan?.['Actual Rows'] ?? 0),
      totalMs: Number(plan['Execution Time'] ?? 0),
    };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : String(error),
      failed: true,
      name: query.name,
      planSummary: null,
      planningMs: 0,
      rows: 0,
      totalMs: 0,
    };
  }
}

function printExplainSummary({ accountId, email, profileId, results, warnMs }) {
  console.log(`Heavy portfolio EXPLAIN ANALYZE`);
  console.log(`User: ${email}`);
  console.log(`Profile: ${profileId}`);
  console.log(`Account: ${accountId}`);
  console.log(`Warn threshold: ${formatMilliseconds(warnMs)}`);
  console.log('');

  for (const result of results) {
    if (result.failed) {
      console.log(`FAIL  ${result.name}  ${result.error}`);
      continue;
    }

    const status = result.totalMs > warnMs ? 'WARN' : 'OK';
    const summary = result.planSummary;

    console.log(
      [
        status.padEnd(4),
        result.name.padEnd(40),
        `exec=${formatMilliseconds(result.totalMs).padStart(10)}`,
        `plan=${formatMilliseconds(result.planningMs).padStart(10)}`,
        `rows=${String(result.rows).padStart(7)}`,
        `read=${String(summary.sharedReadBlocks).padStart(6)}`,
        `hit=${String(summary.sharedHitBlocks).padStart(7)}`,
        `nodes=${summary.nodeTypes.slice(0, 4).join(' > ')}`,
      ].join('  '),
    );
  }
}

async function resolveHeavyAccount(client, profileId, argv) {
  const requestedAccountId = getCliOption(argv, 'account-id');

  if (requestedAccountId) {
    return { accountId: requestedAccountId };
  }

  const result = await client.query(
    `SELECT account."id" AS "accountId",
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
     LIMIT 1`,
    [profileId],
  );

  return result.rows[0] ?? null;
}

function normalizeExplainPlan(value) {
  if (typeof value === 'string') {
    return JSON.parse(value);
  }

  return value;
}

function summarizePlan(plan) {
  const summary = {
    nodeTypes: [],
    sharedHitBlocks: 0,
    sharedReadBlocks: 0,
  };

  visitPlan(plan, summary);

  return summary;
}

function visitPlan(plan, summary) {
  if (!plan) {
    return;
  }

  const nodeType = plan['Node Type'];

  if (nodeType && !summary.nodeTypes.includes(nodeType)) {
    summary.nodeTypes.push(nodeType);
  }

  summary.sharedHitBlocks += Number(plan['Shared Hit Blocks'] ?? 0);
  summary.sharedReadBlocks += Number(plan['Shared Read Blocks'] ?? 0);

  for (const child of plan.Plans ?? []) {
    visitPlan(child, summary);
  }
}

function printUsage() {
  console.log(`Usage: node scripts/explain-heavy-portfolio-queries.mjs --email=<email> [options]

Runs EXPLAIN ANALYZE for representative dashboard/account-detail queries.

Options:
  --email=<email>       User email for target profile lookup
  --profile-id=<id>     Profile id alternative. Use --email if profile has several users
  --account-id=<id>     Account id to inspect. Defaults to the heaviest active account
  --warn-ms=<ms>        Execution-time warning threshold. Defaults to ${DEFAULT_WARN_MS}
  --help                Show this message

Expected flow:
  npm run perf:seed-heavy -- --email=you@example.com --replace
  npm run perf:explain-heavy -- --email=you@example.com
`);
}
