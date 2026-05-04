/**
 * @jest-environment node
 */

import '../../scripts/load-test-env.mjs';

import { afterAll, beforeEach, describe, expect, it } from '@jest/globals';

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_POSITION_ASSET_TYPES,
} from '@/lib/constants/portfolio';
import {
  CREATE_PORTFOLIO_VALUATION_SNAPSHOT_ERRORS,
  createPortfolioValuationSnapshots,
} from '@/lib/portfolio/portfolio-valuations';

import {
  createPortfolioValuationDb,
  disconnectTestDb,
  resetTestAuthState,
  seedPortfolioAccount,
  seedPortfolioPosition,
  seedUser,
} from '../support/test-auth-db';

describe('portfolio valuation integration', () => {
  beforeEach(async () => {
    await resetTestAuthState();
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  it('creates several manual valuation snapshots for accessible positions', async () => {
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
      label: 'Amundi MSCI World ETF',
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
      symbol: 'CW8',
    });
    const secondPosition = await seedPortfolioPosition({
      accountId: account.id,
      label: 'Air Liquide',
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
      symbol: 'AI',
    });

    await expect(
      createPortfolioValuationSnapshots(
        createPortfolioValuationDb().findAccessiblePortfolioPosition,
        createPortfolioValuationDb().createPortfolioValuationSnapshotRecord,
        {
          profileId: owner.profileId,
          accountId: account.id,
          valuedAt: '2025-12-31',
          entries: [
            {
              positionId: position.id,
              value: '500.00',
            },
            {
              positionId: secondPosition.id,
              value: '1250.50',
            },
          ],
        },
      ),
    ).resolves.toMatchObject({
      ok: true,
      snapshots: [
        {
          portfolioPositionId: position.id,
          positionLabel: 'Amundi MSCI World ETF',
          positionSymbol: 'CW8',
          value: '500',
        },
        {
          portfolioPositionId: secondPosition.id,
          positionLabel: 'Air Liquide',
          positionSymbol: 'AI',
          value: '1250.5',
        },
      ],
    });

    await expect(
      createPortfolioValuationDb().listPortfolioValuationSnapshotsByAccountId(
        account.id,
      ),
    ).resolves.toHaveLength(2);
  });

  it('rejects valuation snapshots linked to an archived position', async () => {
    const owner = await seedUser({
      email: 'archived-position-valuation@example.com',
      name: 'Archived Position Valuation',
    });
    const account = await seedPortfolioAccount({
      profileId: owner.profileId,
      name: 'PEA archive',
      kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    });
    const position = await seedPortfolioPosition({
      accountId: account.id,
      label: 'Archived Amundi MSCI World ETF',
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
      isArchived: true,
    });

    await expect(
      createPortfolioValuationSnapshots(
        createPortfolioValuationDb().findAccessiblePortfolioPosition,
        createPortfolioValuationDb().createPortfolioValuationSnapshotRecord,
        {
          profileId: owner.profileId,
          accountId: account.id,
          valuedAt: '2025-12-31',
          entries: [
            {
              positionId: position.id,
              value: '500.00',
            },
          ],
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_VALUATION_SNAPSHOT_ERRORS.positionNotFound,
    });
  });
});
