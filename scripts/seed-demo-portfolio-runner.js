#!/usr/bin/env node

/**
 * @fileoverview Dev-only portfolio demo data seeding helpers.
 */

const { randomUUID } = require('node:crypto');

const {
  BASE_DEMO_ACCOUNT_PREFIX,
  BASE_DEMO_ACCOUNTS,
  EXTRA_DEMO_ACCOUNT_PREFIX,
  EXTRA_DEMO_ACCOUNTS,
  getSeedSummary,
  valuationDates,
} = require('./demo-portfolio-data.js');
const {
  createDevDatabasePool,
  hasHelpFlag,
  resolveTargetProfileId,
} = require('./dev-portfolio-db.js');

const DEMO_CURRENCY = 'EUR';

/**
 * Checks whether the current command asks for usage output instead of a seed.
 *
 * @param {readonly string[]} argv Process argument list.
 * @returns {boolean} Whether a help flag is present.
 */
function hasSeedHelpFlag(argv) {
  return hasHelpFlag(argv);
}

/**
 * Prints usage guidance without opening a database connection.
 *
 * @param {'base' | 'extra'} mode Demo dataset exposed by the entrypoint.
 * @returns {void}
 */
function printSeedUsage(mode) {
  const command =
    mode === 'base' ? 'npm run demo:seed' : 'npm run demo:seed:extra';
  const description =
    mode === 'base'
      ? 'Recreates [Démo] base accounts and removes previous [Démo+] accounts.'
      : 'Recreates only [Démo+] extra accounts for 6+ account chart testing.';

  console.log(`${description}

Usage:
  ${command} -- --email=you@example.com
  ${command} -- --profile-id=<profile id>

If the database contains exactly one signed-in profile, the profile selector can be omitted.`);
}

/**
 * Seeds the requested deterministic demo portfolio dataset.
 *
 * @param {'base' | 'extra'} mode Demo dataset to seed.
 * @returns {Promise<{
 *   mode: 'base' | 'extra';
 *   profileId: string;
 *   accounts: number;
 *   positions: number;
 *   taxLots: number;
 *   transactions: number;
 *   valuationSnapshots: number;
 * }>} Seed summary.
 * @throws {Error} When the target profile cannot be resolved or the seed fails.
 */
async function seedDemoPortfolio(mode) {
  const pool = createDevDatabasePool();
  const client = await pool.connect();

  try {
    const targetProfileId = await resolveTargetProfileId(client, process.argv);
    const accounts = mode === 'base' ? BASE_DEMO_ACCOUNTS : EXTRA_DEMO_ACCOUNTS;
    const prefixes =
      mode === 'base'
        ? [BASE_DEMO_ACCOUNT_PREFIX, EXTRA_DEMO_ACCOUNT_PREFIX]
        : [EXTRA_DEMO_ACCOUNT_PREFIX];

    await client.query('BEGIN');
    await deleteDemoAccounts(client, targetProfileId, prefixes);
    await insertDemoAccounts(client, targetProfileId, accounts);
    await client.query('COMMIT');

    return {
      mode,
      profileId: targetProfileId,
      ...getSeedSummary(accounts),
    };
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

async function deleteDemoAccounts(client, profileId, prefixes) {
  const result = await client.query(
    `SELECT "id"
     FROM "PortfolioAccount"
     WHERE "profileId" = $1
       AND (${prefixes
         .map((_, index) => `"name" LIKE $${index + 2}`)
         .join(' OR ')})`,
    [profileId, ...prefixes.map((prefix) => `${prefix}%`)],
  );
  const accountIds = result.rows.map((row) => row.id);

  if (accountIds.length === 0) {
    return;
  }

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

async function insertDemoAccounts(client, profileId, accounts) {
  for (const account of accounts) {
    const accountId = randomUUID();
    const positionIdsByKey = new Map();

    await client.query(
      `INSERT INTO "PortfolioAccount"
       ("id", "profileId", "name", "kind", "institution", "openedAt", "currency", "isArchived", "taxExitMode", "perContributionDeductibility", "perDeductedContributionShareBps", "perAnnuityType", "perAnnuityStartAge", "createdAt", "updatedAt")
       VALUES ($1, $2, $3, $4, $5, $6::date, $7, FALSE, $8, $9, $10, $11, $12, NOW(), NOW())`,
      [
        accountId,
        profileId,
        account.name,
        account.kind,
        account.institution,
        account.openedAt,
        DEMO_CURRENCY,
        account.taxExitMode ?? null,
        account.perContributionDeductibility ?? null,
        account.perDeductedContributionShareBps ?? null,
        account.perAnnuityType ?? null,
        account.perAnnuityStartAge ?? null,
      ],
    );

    if (account.termDepositContract) {
      await insertTermDepositContract(
        client,
        accountId,
        account.termDepositContract,
      );
    }

    for (const position of account.positions) {
      const positionId = randomUUID();
      positionIdsByKey.set(position.key, positionId);

      await client.query(
        `INSERT INTO "PortfolioPosition"
         ("id", "portfolioAccountId", "label", "symbol", "isin", "assetType",
          "fundProvider", "fundShareClass", "scpiSharePrice", "scpiWithdrawalPrice",
          "bondIssuer", "bondNominalValue", "bondCouponRate", "bondMaturityDate",
          "cryptoNetwork", "cryptoCustody", "isArchived", "createdAt", "updatedAt")
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14::date, $15, $16, $17, NOW(), NOW())`,
        [
          positionId,
          accountId,
          position.label,
          position.symbol,
          position.isin,
          position.assetType,
          position.fundProvider ?? null,
          position.fundShareClass ?? null,
          position.scpiSharePrice ?? null,
          position.scpiWithdrawalPrice ?? null,
          position.bondIssuer ?? null,
          position.bondNominalValue ?? null,
          position.bondCouponRate ?? null,
          position.bondMaturityDate ?? null,
          position.cryptoNetwork ?? null,
          position.cryptoCustody ?? null,
          Boolean(position.isArchived),
        ],
      );

      for (const [index, value] of position.valuations.entries()) {
        const valuedAt =
          position.valuationDates?.[index] ?? valuationDates[index];

        await client.query(
          `INSERT INTO "PortfolioValuationSnapshot"
           ("id", "portfolioPositionId", "source", "value", "valuedAt", "createdAt", "updatedAt")
           VALUES ($1, $2, 'MANUAL', $3, $4::date, NOW(), NOW())`,
          [randomUUID(), positionId, value, valuedAt],
        );
      }
    }

    for (const transaction of account.transactions) {
      const position = transaction.positionKey
        ? account.positions.find((item) => item.key === transaction.positionKey)
        : null;
      const positionId = transaction.positionKey
        ? positionIdsByKey.get(transaction.positionKey)
        : null;

      await client.query(
        `INSERT INTO "PortfolioTransaction"
         ("id", "portfolioAccountId", "portfolioPositionId", "transactionGroupId", "kind", "amount", "currency", "description", "assetType", "assetLabel", "assetSymbol", "assetIsin", "quantity", "unitPrice", "feeAmount", "executedAt", "createdAt", "updatedAt")
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16::date, NOW(), NOW())`,
        [
          randomUUID(),
          accountId,
          positionId ?? null,
          transaction.transactionGroupId ?? null,
          transaction.kind,
          transaction.amount,
          DEMO_CURRENCY,
          transaction.description,
          position?.assetType ?? null,
          position?.label ?? null,
          position?.symbol ?? null,
          position?.isin ?? null,
          transaction.quantity ?? null,
          transaction.unitPrice ?? null,
          transaction.feeAmount ?? null,
          transaction.executedAt,
        ],
      );
    }

    for (const taxLot of account.taxLots ?? []) {
      const positionId = taxLot.positionKey
        ? positionIdsByKey.get(taxLot.positionKey)
        : null;

      await client.query(
        `INSERT INTO "PortfolioTaxLot"
         ("id", "portfolioAccountId", "portfolioPositionId", "kind", "productType", "taxRegime",
          "amount", "taxableProductAmount", "costBasisAmount", "socialContributionsPaidAmount",
          "quantity", "unitPrice", "feeAmount", "currency", "acquiredAt", "availableAt", "disposedAt",
          "notes", "metadata", "createdAt", "updatedAt")
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15::date, $16::date, $17::date,
          $18, $19::jsonb, NOW(), NOW())`,
        [
          randomUUID(),
          accountId,
          positionId ?? null,
          taxLot.kind,
          taxLot.productType ?? null,
          taxLot.taxRegime ?? 'UNKNOWN',
          taxLot.amount ?? null,
          taxLot.taxableProductAmount ?? null,
          taxLot.costBasisAmount ?? null,
          taxLot.socialContributionsPaidAmount ?? null,
          taxLot.quantity ?? null,
          taxLot.unitPrice ?? null,
          taxLot.feeAmount ?? null,
          DEMO_CURRENCY,
          taxLot.acquiredAt,
          taxLot.availableAt ?? null,
          taxLot.disposedAt ?? null,
          taxLot.notes ?? null,
          taxLot.metadata ? JSON.stringify(taxLot.metadata) : null,
        ],
      );
    }
  }
}

async function insertTermDepositContract(client, accountId, contract) {
  await client.query(
    `INSERT INTO "PortfolioTermDepositContract"
     ("id", "portfolioAccountId", "principalAmount", "annualGrossRateBps",
      "maturityDate", "interestPaymentFrequency", "interestPaymentDetails",
      "earlyWithdrawalTerms", "createdAt", "updatedAt")
     VALUES ($1, $2, $3, $4, $5::date, $6, $7, $8, NOW(), NOW())`,
    [
      randomUUID(),
      accountId,
      contract.principalAmount,
      contract.annualGrossRateBps,
      contract.maturityDate,
      contract.interestPaymentFrequency,
      contract.interestPaymentDetails ?? null,
      contract.earlyWithdrawalTerms ?? null,
    ],
  );
}

module.exports = {
  hasSeedHelpFlag,
  printSeedUsage,
  seedDemoPortfolio,
};
