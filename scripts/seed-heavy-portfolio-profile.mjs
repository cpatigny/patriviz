#!/usr/bin/env node

/**
 * @fileoverview Seeds a large deterministic portfolio profile for local
 * production-readiness smoke checks.
 */

import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';

import devPortfolioDb from './dev-portfolio-db.js';

const { createDevDatabasePool, hasHelpFlag, resolveTargetProfileId } =
  devPortfolioDb;

const HEAVY_ACCOUNT_PREFIX = '[Perf]';
const HEAVY_PORTFOLIO_COUNTS = {
  accounts: 20,
  importBatches: 100,
  importRows: 1000,
  positions: 300,
  taxLots: 2000,
  transactions: 50000,
  valuationSnapshots: 20000,
  valuationMonths: 120,
};
const ACCOUNT_KINDS = [
  'PEA',
  'BROKERAGE',
  'LIFE_INSURANCE',
  'CRYPTO',
  'PER',
  'PEE',
  'PERCO',
];
const ASSET_TYPES = [
  'ETF',
  'STOCK',
  'FUND',
  'EURO_FUND',
  'SCPI',
  'BOND',
  'CRYPTO',
];

if (isMainModule(import.meta.url)) {
  void main(process.argv.slice(2)).catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}

/**
 * Builds the deterministic heavy-profile sizing plan used by the seeding
 * script and smoke tests.
 *
 * @returns Expected row counts for the heavy portfolio fixture.
 */
function buildHeavyPortfolioPlan() {
  return { ...HEAVY_PORTFOLIO_COUNTS };
}

async function main(argv) {
  if (hasHelpFlag(argv)) {
    printUsage();
    return;
  }

  const dryRun = argv.includes('--dry-run');
  const replace = argv.includes('--replace');
  const pool = createDevDatabasePool();
  const client = await pool.connect();

  try {
    const profileId = await resolveTargetProfileId(client, argv);
    const plan = buildHeavyPortfolioPlan();

    if (dryRun) {
      console.log(JSON.stringify({ profileId, ...plan }, null, 2));
      return;
    }

    await client.query('BEGIN');

    if (replace) {
      await deleteExistingHeavyPortfolio(client, profileId);
    }

    const seeded = await seedHeavyPortfolio(client, profileId);

    await client.query('COMMIT');
    console.log(JSON.stringify({ profileId, ...seeded }, null, 2));
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

async function seedHeavyPortfolio(client, profileId) {
  const accounts = createHeavyAccounts(profileId);
  const positions = createHeavyPositions(accounts);
  const transactions = createHeavyTransactions(accounts, positions);
  const valuationSnapshots = createHeavyValuationSnapshots(positions);
  const importBatches = createHeavyImportBatches(profileId, accounts);
  const importRows = createHeavyImportRows(importBatches);
  const taxLots = createHeavyTaxLots(accounts, positions, importRows);

  await insertRows(client, 'PortfolioAccount', accounts);
  await insertRows(client, 'PortfolioPosition', positions);
  await insertRows(client, 'PortfolioTransaction', transactions);
  await insertRows(client, 'PortfolioValuationSnapshot', valuationSnapshots);
  await insertRows(client, 'PortfolioTaxImportBatch', importBatches);
  await insertRows(client, 'PortfolioTaxImportRow', importRows);
  await insertRows(client, 'PortfolioTaxLot', taxLots);

  return {
    accounts: accounts.length,
    importBatches: importBatches.length,
    importRows: importRows.length,
    positions: positions.length,
    taxLots: taxLots.length,
    transactions: transactions.length,
    valuationSnapshots: valuationSnapshots.length,
  };
}

async function deleteExistingHeavyPortfolio(client, profileId) {
  const result = await client.query(
    'SELECT "id" FROM "PortfolioAccount" WHERE "profileId" = $1 AND "name" LIKE $2',
    [profileId, `${HEAVY_ACCOUNT_PREFIX}%`],
  );
  const accountIds = result.rows.map((row) => row.id);

  if (accountIds.length === 0) {
    return;
  }

  await client.query(
    'DELETE FROM "PortfolioTaxImportBatch" WHERE "profileId" = $1 AND "portfolioAccountId" = ANY($2::text[])',
    [profileId, accountIds],
  );
  await client.query(
    'DELETE FROM "PortfolioTaxLot" WHERE "portfolioAccountId" = ANY($1::text[])',
    [accountIds],
  );
  await client.query(
    `DELETE FROM "PortfolioValuationSnapshot"
     WHERE "portfolioPositionId" IN (
       SELECT "id" FROM "PortfolioPosition"
       WHERE "portfolioAccountId" = ANY($1::text[])
     )`,
    [accountIds],
  );
  await client.query(
    'DELETE FROM "PortfolioTransaction" WHERE "portfolioAccountId" = ANY($1::text[])',
    [accountIds],
  );
  await client.query(
    'DELETE FROM "PortfolioPosition" WHERE "portfolioAccountId" = ANY($1::text[])',
    [accountIds],
  );
  await client.query(
    'DELETE FROM "PortfolioAccount" WHERE "id" = ANY($1::text[])',
    [accountIds],
  );
}

function createHeavyAccounts(profileId) {
  return Array.from(
    { length: HEAVY_PORTFOLIO_COUNTS.accounts },
    (_, index) => ({
      currency: 'EUR',
      id: randomUUID(),
      institution: `Perf Bank ${index + 1}`,
      isArchived: false,
      kind: ACCOUNT_KINDS[index % ACCOUNT_KINDS.length],
      name: `${HEAVY_ACCOUNT_PREFIX} Compte ${String(index + 1).padStart(2, '0')}`,
      openedAt: '2016-01-01',
      profileId,
    }),
  );
}

function createHeavyPositions(accounts) {
  return accounts.flatMap((account, accountIndex) =>
    Array.from({ length: 15 }, (_, positionIndex) => {
      const assetType =
        account.kind === 'CRYPTO'
          ? 'CRYPTO'
          : ASSET_TYPES[(accountIndex + positionIndex) % ASSET_TYPES.length];

      return {
        assetType,
        id: randomUUID(),
        isin:
          assetType === 'CRYPTO'
            ? null
            : `FRPERF${accountIndex}${positionIndex}`,
        label: `Support perf ${accountIndex + 1}-${positionIndex + 1}`,
        portfolioAccountId: account.id,
        symbol: `P${accountIndex}${positionIndex}`,
      };
    }),
  );
}

function createHeavyTransactions(accounts, positions) {
  const positionsByAccountId = groupBy(positions, 'portfolioAccountId');
  const rows = [];

  for (const account of accounts) {
    const accountPositions = positionsByAccountId.get(account.id) ?? [];

    for (let index = 0; index < 2500; index += 1) {
      const position = accountPositions[index % accountPositions.length];
      const kind = getHeavyTransactionKind(index);
      const isCash = kind === 'CASH_DEPOSIT' || kind === 'CASH_WITHDRAWAL';

      rows.push({
        amount: getHeavyTransactionAmount(index),
        assetType: position?.assetType ?? null,
        currency: 'EUR',
        description: `Flux perf ${index + 1}`,
        executedAt: getHeavyDate(index),
        feeAmount: kind === 'BUY' || kind === 'SELL' ? '1.50' : null,
        id: randomUUID(),
        kind,
        portfolioAccountId: account.id,
        portfolioPositionId: isCash ? null : (position?.id ?? null),
        quantity:
          isCash || kind === 'DIVIDEND' || kind === 'FEE' ? null : '1.00000000',
        unitPrice:
          isCash || kind === 'DIVIDEND' || kind === 'FEE'
            ? null
            : getHeavyTransactionAmount(index),
      });
    }
  }

  return rows;
}

function createHeavyValuationSnapshots(positions) {
  const rows = [];

  for (
    let monthIndex = 0;
    monthIndex < HEAVY_PORTFOLIO_COUNTS.valuationMonths &&
    rows.length < HEAVY_PORTFOLIO_COUNTS.valuationSnapshots;
    monthIndex += 1
  ) {
    for (const [positionIndex, position] of positions.entries()) {
      if (rows.length >= HEAVY_PORTFOLIO_COUNTS.valuationSnapshots) {
        break;
      }

      rows.push({
        id: randomUUID(),
        portfolioPositionId: position.id,
        source: 'MANUAL',
        value: String(1000 + positionIndex * 7 + monthIndex * 12),
        valuedAt: getHeavyMonthEndDate(monthIndex),
      });
    }
  }

  return rows;
}

function createHeavyImportBatches(profileId, accounts) {
  return Array.from(
    { length: HEAVY_PORTFOLIO_COUNTS.importBatches },
    (_, index) => {
      const account = accounts[index % accounts.length];

      return {
        fileName: `heavy-import-${index + 1}.csv`,
        id: randomUUID(),
        kind: account.kind === 'CRYPTO' ? 'CRYPTO_CSV' : 'BROKERAGE_CSV',
        metadata: JSON.stringify({ fixture: 'heavy-portfolio' }),
        portfolioAccountId: account.id,
        profileId,
        rowCount: 10,
        status: index % 5 === 0 ? 'APPLIED' : 'STAGED',
      };
    },
  );
}

function createHeavyImportRows(importBatches) {
  return importBatches.flatMap((batch) =>
    Array.from({ length: 10 }, (_, index) => ({
      batchId: batch.id,
      errorMessage: null,
      id: randomUUID(),
      normalizedData: JSON.stringify({
        acquiredAt: getHeavyDate(index),
        amount: '1000.00',
        kind:
          batch.kind === 'CRYPTO_CSV'
            ? 'CRYPTO_ACQUISITION'
            : 'SECURITY_ACQUISITION',
      }),
      rawData: JSON.stringify({ amount: '1000.00', row: index + 1 }),
      rowIndex: index + 1,
      status: batch.status === 'APPLIED' ? 'APPLIED' : 'READY',
    })),
  );
}

function createHeavyTaxLots(accounts, positions, importRows) {
  const positionsByAccountId = groupBy(positions, 'portfolioAccountId');

  return Array.from({ length: HEAVY_PORTFOLIO_COUNTS.taxLots }, (_, index) => {
    const account = accounts[index % accounts.length];
    const accountPositions = positionsByAccountId.get(account.id) ?? [];
    const position = accountPositions[index % accountPositions.length];
    const sourceImportRow =
      index < importRows.length ? importRows[index] : null;

    return {
      acquiredAt: getHeavyDate(index),
      amount: '1000.00',
      costBasisAmount: '950.00',
      currency: 'EUR',
      id: randomUUID(),
      kind:
        account.kind === 'CRYPTO'
          ? 'CRYPTO_ACQUISITION'
          : 'SECURITY_ACQUISITION',
      portfolioAccountId: account.id,
      portfolioPositionId: position?.id ?? null,
      productType: account.kind === 'CRYPTO' ? 'CRYPTO_ASSET' : 'SECURITY',
      quantity: '1.00000000',
      sourceImportRowId: sourceImportRow?.id ?? null,
      taxRegime: account.kind === 'CRYPTO' ? 'CAPITAL_GAINS' : 'PFU',
      unitPrice: '1000.00000000',
    };
  });
}

async function insertRows(client, tableName, rows) {
  if (rows.length === 0) {
    return;
  }

  const rowsWithTimestamps = rows.map(addPersistenceTimestamps);
  const columns = Object.keys(rowsWithTimestamps[0]);
  const quotedColumns = columns.map((column) => `"${column}"`).join(', ');

  for (let offset = 0; offset < rowsWithTimestamps.length; offset += 500) {
    const chunk = rowsWithTimestamps.slice(offset, offset + 500);
    const values = [];
    const placeholders = chunk.map((row, rowIndex) => {
      const rowPlaceholders = columns.map((column, columnIndex) => {
        values.push(row[column] ?? null);
        return `$${rowIndex * columns.length + columnIndex + 1}`;
      });

      return `(${rowPlaceholders.join(', ')})`;
    });

    await client.query(
      `INSERT INTO "${tableName}" (${quotedColumns}) VALUES ${placeholders.join(', ')}`,
      values,
    );
  }
}

function addPersistenceTimestamps(row) {
  const now = new Date();

  return {
    createdAt: now,
    updatedAt: now,
    ...row,
  };
}

function getHeavyTransactionKind(index) {
  if (index % 25 === 0) {
    return 'CASH_DEPOSIT';
  }

  if (index % 97 === 0) {
    return 'CASH_WITHDRAWAL';
  }

  if (index % 29 === 0) {
    return 'DIVIDEND';
  }

  if (index % 41 === 0) {
    return 'FEE';
  }

  return index % 3 === 0 ? 'SELL' : 'BUY';
}

function getHeavyTransactionAmount(index) {
  return String(50 + (index % 400));
}

function getHeavyDate(index) {
  const date = new Date(Date.UTC(2016, 0, 1));
  date.setUTCDate(date.getUTCDate() + (index % 3650));

  return date.toISOString().slice(0, 10);
}

function getHeavyMonthEndDate(index) {
  const date = new Date(Date.UTC(2016, index + 1, 0));

  return date.toISOString().slice(0, 10);
}

function groupBy(rows, key) {
  const grouped = new Map();

  for (const row of rows) {
    const values = grouped.get(row[key]) ?? [];
    values.push(row);
    grouped.set(row[key], values);
  }

  return grouped;
}

function printUsage() {
  console.log(`Usage: node scripts/seed-heavy-portfolio-profile.mjs --email=<email> [--replace] [--dry-run]

Seeds a deterministic heavy portfolio fixture:
- 10 years of dated history
- 20 accounts
- 300 positions
- 50k transactions
- 20k valuation snapshots
- fiscal import batches and tax lots

Options:
  --email=<email>       Target user email.
  --profile-id=<id>     Target profile id instead of email.
  --replace             Delete existing [Perf] accounts for the profile first.
  --dry-run             Print expected counts without writing rows.
`);
}

function isMainModule(metaUrl) {
  return process.argv[1] === fileURLToPath(metaUrl);
}

export { buildHeavyPortfolioPlan };
