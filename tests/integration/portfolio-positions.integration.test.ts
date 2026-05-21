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
  CREATE_PORTFOLIO_POSITION_ERRORS,
  createPortfolioPosition,
  deletePortfolioPosition,
  UPDATE_PORTFOLIO_POSITION_ERRORS,
  updatePortfolioPosition,
} from '@/lib/portfolio/portfolio-positions';

import {
  createPortfolioPositionDb,
  disconnectTestDb,
  resetTestAuthState,
  seedPortfolioAccount,
  seedPortfolioPosition,
  seedPortfolioTransaction,
  seedPortfolioValuationSnapshot,
  seedUser,
} from '../support/test-auth-db';

describe('portfolio position integration', () => {
  beforeEach(async () => {
    await resetTestAuthState();
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  it('creates a normalized position shell for one profile-owned account', async () => {
    const user = await seedUser({
      email: 'owner@example.com',
      name: 'Owner',
    });
    const account = await seedPortfolioAccount({
      profileId: user.profileId,
      name: 'PEA principal',
      kind: PORTFOLIO_ACCOUNT_KINDS.pea,
      institution: 'Boursobank',
    });

    await expect(
      createPortfolioPosition(
        createPortfolioPositionDb().findAccessiblePortfolioAccount,
        createPortfolioPositionDb().createPortfolioPositionRecord,
        {
          profileId: user.profileId,
          accountId: account.id,
          label: '  Air Liquide  ',
          assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
          symbol: '  AI  ',
          isin: '  fr0000120073  ',
        },
      ),
    ).resolves.toMatchObject({
      ok: true,
      position: {
        label: 'Air Liquide',
        assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
        symbol: 'AI',
        isin: 'FR0000120073',
      },
    });
  });

  it('rejects duplicate ISIN values inside one account but allows the same ISIN in another account', async () => {
    const user = await seedUser({
      email: 'duplicate-isin@example.com',
      name: 'Duplicate ISIN',
    });
    const firstAccount = await seedPortfolioAccount({
      profileId: user.profileId,
      name: 'PEA principal',
      kind: PORTFOLIO_ACCOUNT_KINDS.pea,
      institution: 'Boursobank',
    });
    const secondAccount = await seedPortfolioAccount({
      profileId: user.profileId,
      name: 'CTO principal',
      kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
      institution: 'Trade Republic',
    });
    const positionDb = createPortfolioPositionDb();

    await expect(
      createPortfolioPosition(
        positionDb.findAccessiblePortfolioAccount,
        positionDb.createPortfolioPositionRecord,
        {
          profileId: user.profileId,
          accountId: firstAccount.id,
          label: 'Amundi World',
          assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
          symbol: 'CW8',
          isin: 'LU1681043599',
        },
      ),
    ).resolves.toMatchObject({ ok: true });

    await expect(
      createPortfolioPosition(
        positionDb.findAccessiblePortfolioAccount,
        positionDb.createPortfolioPositionRecord,
        {
          profileId: user.profileId,
          accountId: firstAccount.id,
          label: 'Amundi World doublon',
          assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
          symbol: 'CW8',
          isin: 'LU1681043599',
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_POSITION_ERRORS.duplicateIsin,
    });

    await expect(
      createPortfolioPosition(
        positionDb.findAccessiblePortfolioAccount,
        positionDb.createPortfolioPositionRecord,
        {
          profileId: user.profileId,
          accountId: secondAccount.id,
          label: 'Amundi World CTO',
          assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
          symbol: 'CW8',
          isin: 'LU1681043599',
        },
      ),
    ).resolves.toMatchObject({ ok: true });
  });

  it('updates one position shell in a profile-owned account', async () => {
    const owner = await seedUser({
      email: 'owner@example.com',
      name: 'Owner',
    });
    const account = await seedPortfolioAccount({
      profileId: owner.profileId,
      name: 'PEA principal',
      kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    });
    const position = await seedPortfolioPosition({
      accountId: account.id,
      label: 'Air Liquide',
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
      symbol: 'AI',
      isin: 'FR0000120073',
    });

    await expect(
      updatePortfolioPosition(
        createPortfolioPositionDb().findAccessiblePortfolioPosition,
        createPortfolioPositionDb().countLinkedPortfolioTransactions,
        createPortfolioPositionDb().countLinkedPortfolioValuationSnapshots,
        createPortfolioPositionDb().updatePortfolioPositionRecord,
        {
          profileId: owner.profileId,
          accountId: account.id,
          positionId: position.id,
          label: '  Amundi World  ',
          assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
          symbol: '  CW8  ',
          isin: '  lu1681043599  ',
        },
      ),
    ).resolves.toMatchObject({
      ok: true,
      position: {
        label: 'Amundi World',
        assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
        symbol: 'CW8',
        isin: 'LU1681043599',
      },
    });
  });

  it('rejects changing a position type once transaction history exists', async () => {
    const owner = await seedUser({
      email: 'locked-position-type@example.com',
      name: 'Locked Position Type',
    });
    const account = await seedPortfolioAccount({
      profileId: owner.profileId,
      name: 'PEA principal',
      kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    });
    const position = await seedPortfolioPosition({
      accountId: account.id,
      label: 'Air Liquide',
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
      symbol: 'AI',
      isin: 'FR0000120073',
    });

    await seedPortfolioTransaction({
      accountId: account.id,
      kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
      executedAt: new Date('2026-04-01T00:00:00.000Z'),
      portfolioPositionId: position.id,
      assetLabel: position.label,
      assetType: position.assetType,
      ...(position.symbol ? { assetSymbol: position.symbol } : {}),
      quantity: '10.00000000',
      amount: '0.00',
    });

    await expect(
      updatePortfolioPosition(
        createPortfolioPositionDb().findAccessiblePortfolioPosition,
        createPortfolioPositionDb().countLinkedPortfolioTransactions,
        createPortfolioPositionDb().countLinkedPortfolioValuationSnapshots,
        createPortfolioPositionDb().updatePortfolioPositionRecord,
        {
          profileId: owner.profileId,
          accountId: account.id,
          positionId: position.id,
          label: 'Air Liquide',
          assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
          symbol: 'AI',
          isin: 'FR0000120073',
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: 'ASSET_TYPE_LOCKED',
    });
  });

  it('rejects updating a position to another position ISIN in the same account', async () => {
    const owner = await seedUser({
      email: 'duplicate-isin-update@example.com',
      name: 'Duplicate ISIN Update',
    });
    const account = await seedPortfolioAccount({
      profileId: owner.profileId,
      name: 'PEA principal',
      kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    });
    await seedPortfolioPosition({
      accountId: account.id,
      label: 'Amundi World',
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
      symbol: 'CW8',
      isin: 'LU1681043599',
    });
    const targetPosition = await seedPortfolioPosition({
      accountId: account.id,
      label: 'Air Liquide',
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
      symbol: 'AI',
      isin: 'FR0000120073',
    });

    await expect(
      updatePortfolioPosition(
        createPortfolioPositionDb().findAccessiblePortfolioPosition,
        createPortfolioPositionDb().countLinkedPortfolioTransactions,
        createPortfolioPositionDb().countLinkedPortfolioValuationSnapshots,
        createPortfolioPositionDb().updatePortfolioPositionRecord,
        {
          profileId: owner.profileId,
          accountId: account.id,
          positionId: targetPosition.id,
          label: 'Air Liquide',
          assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
          symbol: 'AI',
          isin: 'LU1681043599',
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: UPDATE_PORTFOLIO_POSITION_ERRORS.duplicateIsin,
    });
  });

  it('deletes one accessible position shell with no linked transactions', async () => {
    const owner = await seedUser({
      email: 'owner@example.com',
      name: 'Owner',
    });
    const account = await seedPortfolioAccount({
      profileId: owner.profileId,
      name: 'PEA principal',
      kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    });
    const position = await seedPortfolioPosition({
      accountId: account.id,
      label: 'Air Liquide',
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
    });

    await expect(
      deletePortfolioPosition(
        createPortfolioPositionDb().findAccessiblePortfolioPosition,
        createPortfolioPositionDb().countLinkedPortfolioTransactions,
        createPortfolioPositionDb().countLinkedPortfolioValuationSnapshots,
        createPortfolioPositionDb().deletePortfolioPositionRecord,
        {
          profileId: owner.profileId,
          accountId: account.id,
          positionId: position.id,
        },
      ),
    ).resolves.toEqual({ ok: true });

    await expect(
      createPortfolioPositionDb().listPortfolioPositionsByAccountId(account.id),
    ).resolves.toEqual([]);
  });

  it('rejects deletion when a transaction is still linked to the position', async () => {
    const owner = await seedUser({
      email: 'owner@example.com',
      name: 'Owner',
    });
    const account = await seedPortfolioAccount({
      profileId: owner.profileId,
      name: 'PEA principal',
      kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    });
    const position = await seedPortfolioPosition({
      accountId: account.id,
      label: 'Air Liquide',
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
      symbol: 'AI',
    });

    await seedPortfolioTransaction({
      accountId: account.id,
      kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
      executedAt: new Date('2026-04-01T00:00:00.000Z'),
      portfolioPositionId: position.id,
      assetLabel: position.label,
      assetType: position.assetType,
      ...(position.symbol ? { assetSymbol: position.symbol } : {}),
      quantity: '10.00000000',
      amount: '0.00',
    });

    await expect(
      deletePortfolioPosition(
        createPortfolioPositionDb().findAccessiblePortfolioPosition,
        createPortfolioPositionDb().countLinkedPortfolioTransactions,
        createPortfolioPositionDb().countLinkedPortfolioValuationSnapshots,
        createPortfolioPositionDb().deletePortfolioPositionRecord,
        {
          profileId: owner.profileId,
          accountId: account.id,
          positionId: position.id,
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: 'LINKED_HISTORY_EXISTS',
    });
  });

  it('rejects deletion when a valuation snapshot is still linked to the position', async () => {
    const owner = await seedUser({
      email: 'valuation-linked-position@example.com',
      name: 'Valuation Linked Position',
    });
    const account = await seedPortfolioAccount({
      profileId: owner.profileId,
      name: 'PEA principal',
      kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    });
    const position = await seedPortfolioPosition({
      accountId: account.id,
      label: 'Air Liquide',
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
      symbol: 'AI',
    });

    await seedPortfolioValuationSnapshot({
      positionId: position.id,
      valuedAt: new Date('2026-04-01T00:00:00.000Z'),
      value: '500.00',
    });

    await expect(
      deletePortfolioPosition(
        createPortfolioPositionDb().findAccessiblePortfolioPosition,
        createPortfolioPositionDb().countLinkedPortfolioTransactions,
        createPortfolioPositionDb().countLinkedPortfolioValuationSnapshots,
        createPortfolioPositionDb().deletePortfolioPositionRecord,
        {
          profileId: owner.profileId,
          accountId: account.id,
          positionId: position.id,
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: 'LINKED_HISTORY_EXISTS',
    });
  });
});
