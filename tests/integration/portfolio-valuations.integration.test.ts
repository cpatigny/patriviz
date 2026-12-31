/**
 * @jest-environment node
 */

import '../../scripts/load-test-env.mjs';

import { afterAll, beforeEach, describe, expect, it } from '@jest/globals';

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_POSITION_ASSET_TYPES,
} from '@/lib/constants/portfolio';
import { listPrismaLatestPortfolioPositionValuationsByAccountIdForProfile } from '@/lib/portfolio/portfolio-valuation-repository';
import {
  CREATE_PORTFOLIO_VALUATION_SNAPSHOT_ERRORS,
  createPortfolioValuationSnapshots,
  updatePortfolioValuationSnapshot,
} from '@/lib/portfolio/portfolio-valuations';

import {
  createPortfolioValuationDb,
  disconnectTestDb,
  resetTestAuthState,
  seedPortfolioAccount,
  seedPortfolioPosition,
  seedPortfolioValuationSnapshot,
  seedUser,
} from '../support/test-auth-db';

describe('portfolio valuation integration', () => {
  beforeEach(async () => {
    await resetTestAuthState();
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  it('selects the latest values strictly before the chosen day within the owning profile', async () => {
    const owner = await seedUser({ email: 'owner@example.com', name: 'Owner' });
    const other = await seedUser({ email: 'other@example.com', name: 'Other' });
    const account = await seedPortfolioAccount({
      profileId: owner.profileId,
      name: 'PEA principal',
      kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    });
    const position = await seedPortfolioPosition({
      accountId: account.id,
      label: 'ETF',
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
    });
    const laterPosition = await seedPortfolioPosition({
      accountId: account.id,
      label: 'Action',
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
    });
    const cutoff = new Date('2025-12-15');
    const previousDate = new Date('2025-12-10');
    await seedPortfolioValuationSnapshot({
      positionId: position.id,
      valuedAt: new Date('2025-12-01'),
      value: '450',
    });
    await seedPortfolioValuationSnapshot({
      positionId: position.id,
      valuedAt: previousDate,
      value: '500',
    });
    await seedPortfolioValuationSnapshot({
      positionId: position.id,
      valuedAt: cutoff,
      value: '600',
    });
    await seedPortfolioValuationSnapshot({
      positionId: laterPosition.id,
      valuedAt: new Date('2025-12-31'),
      value: '700',
    });

    await expect(
      listPrismaLatestPortfolioPositionValuationsByAccountIdForProfile(
        owner.profileId,
        account.id,
        cutoff,
      ),
    ).resolves.toEqual([
      {
        portfolioPositionId: position.id,
        valuedAt: previousDate,
        value: '500',
      },
    ]);
    await expect(
      listPrismaLatestPortfolioPositionValuationsByAccountIdForProfile(
        other.profileId,
        account.id,
        cutoff,
      ),
    ).resolves.toEqual([]);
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
        createPortfolioValuationDb().upsertPortfolioValuationSnapshotRecords,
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
        createPortfolioValuationDb().upsertPortfolioValuationSnapshotRecords,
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

  it('rejects negative valuation values at the database boundary', async () => {
    const owner = await seedUser({
      email: 'negative-valuation@example.com',
      name: 'Negative Valuation',
    });
    const account = await seedPortfolioAccount({
      profileId: owner.profileId,
      name: 'PEA contrainte',
      kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    });
    const position = await seedPortfolioPosition({
      accountId: account.id,
      label: 'Amundi MSCI World ETF',
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
    });

    await expect(
      createPortfolioValuationDb().upsertPortfolioValuationSnapshotRecords([
        {
          portfolioPositionId: position.id,
          source: 'MANUAL',
          valuedAt: new Date('2025-12-31T00:00:00.000Z'),
          value: '-1.00',
        },
      ]),
    ).rejects.toThrow();
  });

  it('updates the existing valuation when the same position is valued twice on one date', async () => {
    const owner = await seedUser({
      email: 'duplicate-valuation-date@example.com',
      name: 'Duplicate Valuation Date',
    });
    const account = await seedPortfolioAccount({
      profileId: owner.profileId,
      name: 'PEA duplicate date',
      kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    });
    const position = await seedPortfolioPosition({
      accountId: account.id,
      label: 'Amundi MSCI World ETF',
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
      symbol: 'CW8',
    });

    const firstResult = await createPortfolioValuationSnapshots(
      createPortfolioValuationDb().findAccessiblePortfolioPosition,
      createPortfolioValuationDb().upsertPortfolioValuationSnapshotRecords,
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
    );
    const secondResult = await createPortfolioValuationSnapshots(
      createPortfolioValuationDb().findAccessiblePortfolioPosition,
      createPortfolioValuationDb().upsertPortfolioValuationSnapshotRecords,
      {
        profileId: owner.profileId,
        accountId: account.id,
        valuedAt: '2025-12-31',
        entries: [
          {
            positionId: position.id,
            value: '650.25',
          },
        ],
      },
    );

    if (!firstResult.ok || !secondResult.ok) {
      throw new Error('Expected duplicate-date valuation upsert to succeed');
    }

    expect(secondResult.snapshots[0]).toMatchObject({
      id: firstResult.snapshots[0]!.id,
      portfolioPositionId: position.id,
      value: '650.25',
    });

    await expect(
      createPortfolioValuationDb().listPortfolioValuationSnapshotsByAccountId(
        account.id,
      ),
    ).resolves.toMatchObject([
      {
        id: firstResult.snapshots[0]!.id,
        portfolioPositionId: position.id,
        value: '650.25',
      },
    ]);
  });

  it('rolls back a failed date merge before replacing the conflicting snapshot', async () => {
    const owner = await seedUser({
      email: 'valuation-date-merge@example.com',
      name: 'Valuation Date Merge',
    });
    const account = await seedPortfolioAccount({
      profileId: owner.profileId,
      name: 'PEA date merge',
      kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    });
    const position = await seedPortfolioPosition({
      accountId: account.id,
      label: 'Amundi MSCI World ETF',
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
      symbol: 'CW8',
    });
    const editedSnapshot = await seedPortfolioValuationSnapshot({
      positionId: position.id,
      valuedAt: new Date('2025-12-15T00:00:00.000Z'),
      value: '500.00',
    });
    const conflictingSnapshot = await seedPortfolioValuationSnapshot({
      positionId: position.id,
      valuedAt: new Date('2025-12-31T00:00:00.000Z'),
      value: '650.00',
    });

    // A failed update must restore the conflicting row deleted earlier in the transaction.
    await expect(
      createPortfolioValuationDb().updatePortfolioValuationSnapshotRecord({
        accountId: account.id,
        portfolioPositionId: position.id,
        profileId: owner.profileId,
        snapshotId: editedSnapshot.id,
        valuedAt: conflictingSnapshot.valuedAt,
        value: '-1.00',
      }),
    ).rejects.toMatchObject({
      constraint: 'PortfolioValuationSnapshot_value_non_negative',
    });
    await expect(
      createPortfolioValuationDb().listPortfolioValuationSnapshotsByAccountId(
        account.id,
      ),
    ).resolves.toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: editedSnapshot.id,
          value: editedSnapshot.value,
        }),
        expect.objectContaining({
          id: conflictingSnapshot.id,
          value: conflictingSnapshot.value,
        }),
      ]),
    );

    await expect(
      updatePortfolioValuationSnapshot(
        createPortfolioValuationDb().findAccessiblePortfolioValuationSnapshot,
        createPortfolioValuationDb().updatePortfolioValuationSnapshotRecord,
        {
          accountId: account.id,
          profileId: owner.profileId,
          snapshotId: editedSnapshot.id,
          valuedAt: '2025-12-31',
          value: '700.25',
        },
      ),
    ).resolves.toMatchObject({
      deletedSnapshotIds: [conflictingSnapshot.id],
      ok: true,
      snapshot: {
        id: editedSnapshot.id,
        portfolioPositionId: position.id,
        value: '700.25',
        valuedAt: expect.any(Date),
      },
    });

    await expect(
      createPortfolioValuationDb().listPortfolioValuationSnapshotsByAccountId(
        account.id,
      ),
    ).resolves.toMatchObject([
      {
        id: editedSnapshot.id,
        portfolioPositionId: position.id,
        value: '700.25',
      },
    ]);
  });
});
