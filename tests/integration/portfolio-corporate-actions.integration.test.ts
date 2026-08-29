/**
 * @jest-environment node
 */

import '../../scripts/load-test-env.mjs';

import { afterAll, beforeEach, describe, expect, it } from '@jest/globals';
import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_POSITION_ASSET_TYPES,
  PORTFOLIO_TRANSACTION_KINDS,
} from '@/lib/constants/portfolio';
import {
  disconnectTestDb,
  resetTestAuthState,
  seedPortfolioAccount,
  seedPortfolioCorporateAction,
  seedPortfolioPosition,
  seedPortfolioTransaction,
  seedUser,
} from '../support/test-auth-db';
import { pool } from '../support/test-db-lifecycle';

describe('portfolio corporate action cash-in-lieu integration', () => {
  beforeEach(async () => {
    await resetTestAuthState();
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  it('persists exact cash proceeds and keeps profile-scoped reads isolated', async () => {
    const owner = await seedUser({ email: 'soulte-owner@example.com' });
    const other = await seedUser({ email: 'soulte-other@example.com' });
    const account = await seedPortfolioAccount({
      kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
      name: 'CTO soulte',
      profileId: owner.profileId,
    });
    const position = await seedPortfolioPosition({
      accountId: account.id,
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
      label: 'Action Test',
    });
    await seedPortfolioTransaction({
      accountId: account.id,
      amount: '370.00',
      assetLabel: position.label,
      assetType: position.assetType,
      executedAt: new Date('2026-01-10T00:00:00.000Z'),
      kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
      portfolioPositionId: position.id,
      quantity: '37.00000000',
      unitPrice: '10.00000000',
    });
    const action = await seedPortfolioCorporateAction({
      accountId: account.id,
      cashInLieuAmount: '42.17',
      effectiveAt: new Date('2026-02-10T00:00:00.000Z'),
      intradayOrder: 1,
      kind: 'REVERSE_SPLIT',
      positionId: position.id,
      ratioDenominator: 10,
      ratioNumerator: 1,
      resultingQuantity: '3.00000000',
      resultingQuantitySource: 'REPORTED',
    });
    const persisted = await pool.query(
      `SELECT action."cashInLieuAmount"::text AS amount
       FROM "PortfolioCorporateAction" action
       INNER JOIN "PortfolioAccount" account
         ON account."id" = action."portfolioAccountId"
       WHERE action."id" = $1 AND account."profileId" = $2`,
      [action.id, owner.profileId],
    );
    expect(persisted.rows[0]?.amount).toBe('42.17');
    const crossProfile = await pool.query(
      `SELECT action."id"
       FROM "PortfolioCorporateAction" action
       INNER JOIN "PortfolioAccount" account
         ON account."id" = action."portfolioAccountId"
       WHERE action."id" = $1 AND account."profileId" = $2`,
      [action.id, other.profileId],
    );
    expect(crossProfile.rows).toEqual([]);

    await pool.query(
      `UPDATE "PortfolioCorporateAction"
       SET "cashInLieuAmount" = NULL WHERE "id" = $1`,
      [action.id],
    );
    const cleared = await pool.query(
      `SELECT "cashInLieuAmount" FROM "PortfolioCorporateAction"
       WHERE "id" = $1`,
      [action.id],
    );
    expect(cleared.rows[0]?.cashInLieuAmount).toBeNull();
  });
});
