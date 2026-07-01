/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import type { PortfolioValuationSnapshotSummary } from '@/lib/types/portfolio';

import type { DeletePortfolioValuationState } from './valuation-actions';
import type { PortfolioValuationFormState } from '../_components/portfolio-valuation-form-state';

type RequireCurrentProfileMock = () => Promise<{
  email: string;
  profile: { displayName: string | null; id: string };
  userId: string;
} | null>;

type FindPrismaPortfolioPositionByIdForProfileAndAccountMock = (
  profileId: string,
  accountId: string,
  positionId: string,
) => Promise<{
  assetType: string;
  id: string;
  isin: string | null;
  label: string;
  symbol: string | null;
} | null>;

type FindPrismaPortfolioAccountByIdForProfileMock = (
  profileId: string,
  accountId: string,
) => Promise<{
  id: string;
  openedAt: Date;
} | null>;

type FindPrismaPortfolioValuationSnapshotByIdForProfileAndAccountMock = (
  profileId: string,
  accountId: string,
  snapshotId: string,
) => Promise<PortfolioValuationSnapshotSummary | null>;

type UpsertPrismaPortfolioValuationSnapshotsMock = (
  inputs: readonly {
    portfolioPositionId: string;
    source: 'MANUAL';
    valuedAt: Date;
    value: string;
  }[],
) => Promise<PortfolioValuationSnapshotSummary[]>;

type UpdatePrismaPortfolioValuationSnapshotMock = (input: {
  accountId: string;
  portfolioPositionId: string;
  profileId: string;
  snapshotId: string;
  valuedAt: Date;
  value: string;
}) => Promise<{
  deletedSnapshotIds: string[];
  snapshot: PortfolioValuationSnapshotSummary;
} | null>;

type DeletePrismaPortfolioValuationSnapshotMock = (input: {
  accountId: string;
  profileId: string;
  snapshotId: string;
}) => Promise<boolean>;

type RevalidatePathMock = (path: string) => void;
type InvalidatePortfolioCachesForAccountMock = (input: {
  accountId: string;
  profile: { displayName: string | null; id: string };
}) => Promise<number>;

const requireCurrentProfileMock =
  jest.fn() as jest.MockedFunction<RequireCurrentProfileMock>;
const findPrismaPortfolioAccountByIdForProfileMock =
  jest.fn() as jest.MockedFunction<FindPrismaPortfolioAccountByIdForProfileMock>;
const findPrismaPortfolioPositionByIdForProfileAndAccountMock =
  jest.fn() as jest.MockedFunction<FindPrismaPortfolioPositionByIdForProfileAndAccountMock>;
const findPrismaPortfolioValuationSnapshotByIdForProfileAndAccountMock =
  jest.fn() as jest.MockedFunction<FindPrismaPortfolioValuationSnapshotByIdForProfileAndAccountMock>;
const upsertPrismaPortfolioValuationSnapshotsMock =
  jest.fn() as jest.MockedFunction<UpsertPrismaPortfolioValuationSnapshotsMock>;
const updatePrismaPortfolioValuationSnapshotMock =
  jest.fn() as jest.MockedFunction<UpdatePrismaPortfolioValuationSnapshotMock>;
const deletePrismaPortfolioValuationSnapshotMock =
  jest.fn() as jest.MockedFunction<DeletePrismaPortfolioValuationSnapshotMock>;
const revalidatePathMock = jest.fn() as jest.MockedFunction<RevalidatePathMock>;
const invalidatePortfolioCachesForAccountMock =
  jest.fn() as jest.MockedFunction<InvalidatePortfolioCachesForAccountMock>;
const recomputePortfolioAnalyticsForTouchedAccountsMock =
  jest.fn<() => Promise<unknown>>();
const assertCanCreateValuationsMock = jest.fn();
const writeServerLogMock = jest.fn();

jest.mock('@/lib/auth/profile-runtime', () => ({
  requireCurrentProfile: requireCurrentProfileMock,
}));

jest.mock('@/lib/cache/portfolio-cache-invalidation', () => ({
  invalidatePortfolioCachesForAccount: invalidatePortfolioCachesForAccountMock,
}));

jest.mock('@/lib/portfolio/portfolio-analytics-aggregate-rebuild', () => ({
  PORTFOLIO_ANALYTICS_REBUILD_REASONS: {
    mutation: 'mutation',
    ownerAdmin: 'owner-admin',
  },
  recomputePortfolioAnalyticsForTouchedAccounts:
    recomputePortfolioAnalyticsForTouchedAccountsMock,
}));

jest.mock('@/lib/billing/billing-usage', () => ({
  assertCanCreateValuations: assertCanCreateValuationsMock,
  withBillingQuotaLock: async (
    _profileId: string,
    operation: () => Promise<unknown>,
  ) => operation(),
}));

jest.mock('@/lib/observability/server-logger', () => ({
  writeServerLog: writeServerLogMock,
}));

jest.mock('@/lib/portfolio/portfolio-account-repository', () => ({
  findPrismaPortfolioAccountByIdForProfile:
    findPrismaPortfolioAccountByIdForProfileMock,
}));

jest.mock('@/lib/portfolio/portfolio-position-repository', () => ({
  findPrismaPortfolioPositionByIdForProfileAndAccount:
    findPrismaPortfolioPositionByIdForProfileAndAccountMock,
}));

jest.mock('@/lib/portfolio/portfolio-valuation-repository', () => ({
  deletePrismaPortfolioValuationSnapshot:
    deletePrismaPortfolioValuationSnapshotMock,
  findPrismaPortfolioValuationSnapshotByIdForProfileAndAccount:
    findPrismaPortfolioValuationSnapshotByIdForProfileAndAccountMock,
  updatePrismaPortfolioValuationSnapshot:
    updatePrismaPortfolioValuationSnapshotMock,
  upsertPrismaPortfolioValuationSnapshots:
    upsertPrismaPortfolioValuationSnapshotsMock,
}));

jest.mock('next/cache', () => ({
  revalidatePath: revalidatePathMock,
}));

describe('portfolio valuation actions', () => {
  const initialFormState: PortfolioValuationFormState = {
    focusField: null,
    message: null,
    status: 'idle',
    valueError: null,
  };
  const initialDeleteState: DeletePortfolioValuationState = {
    message: null,
    status: 'idle',
  };

  beforeEach(() => {
    requireCurrentProfileMock.mockReset();
    findPrismaPortfolioAccountByIdForProfileMock.mockReset();
    findPrismaPortfolioAccountByIdForProfileMock.mockResolvedValue({
      id: 'account-1',
      openedAt: new Date('2025-12-01T00:00:00.000Z'),
    });
    findPrismaPortfolioPositionByIdForProfileAndAccountMock.mockReset();
    findPrismaPortfolioValuationSnapshotByIdForProfileAndAccountMock.mockReset();
    upsertPrismaPortfolioValuationSnapshotsMock.mockReset();
    updatePrismaPortfolioValuationSnapshotMock.mockReset();
    deletePrismaPortfolioValuationSnapshotMock.mockReset();
    assertCanCreateValuationsMock.mockReset();
    assertCanCreateValuationsMock.mockResolvedValue({ ok: true } as never);
    revalidatePathMock.mockReset();
    writeServerLogMock.mockReset();
    recomputePortfolioAnalyticsForTouchedAccountsMock.mockReset();
    recomputePortfolioAnalyticsForTouchedAccountsMock.mockResolvedValue({
      ok: true,
    });
    invalidatePortfolioCachesForAccountMock.mockResolvedValue(0);
  });

  it('returns a schema validation error when no valuation value is filled', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
      userId: 'user-1',
    });

    const { createPortfolioValuationSnapshotAction } =
      await import('./valuation-actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('valuedAt', '2025-12-31');
    formData.append('positionIds', 'position-1');
    formData.append('positionValues', '');

    await expect(
      createPortfolioValuationSnapshotAction(initialFormState, formData),
    ).resolves.toEqual({
      focusField: 'value',
      message:
        'Renseignez au moins une valorisation valide, supérieure à 0 avec 2 décimales maximum',
      status: 'error',
      valueError:
        'Renseignez au moins une valorisation valide, supérieure à 0 avec 2 décimales maximum',
    });
  });

  it('returns a success state after creating several valid valuation snapshots', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
      userId: 'user-1',
    });
    findPrismaPortfolioPositionByIdForProfileAndAccountMock.mockImplementation(
      async (_profileId, _accountId, positionId) => ({
        id: positionId,
        label:
          positionId === 'position-1' ? 'Amundi MSCI World ETF' : 'Air Liquide',
        symbol: positionId === 'position-1' ? 'CW8' : 'AI',
        isin: null,
        assetType: 'ETF',
      }),
    );
    upsertPrismaPortfolioValuationSnapshotsMock.mockResolvedValue([
      createSnapshotRecord({
        id: 'snapshot-1',
        portfolioPositionId: 'position-1',
        positionLabel: 'Amundi MSCI World ETF',
        positionSymbol: 'CW8',
        value: '500.00',
      }),
      createSnapshotRecord({
        id: 'snapshot-2',
        portfolioPositionId: 'position-2',
        positionLabel: 'Air Liquide',
        positionSymbol: 'AI',
        value: '1250.50',
      }),
    ]);

    const { createPortfolioValuationSnapshotAction } =
      await import('./valuation-actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('valuedAt', '2025-12-31');
    formData.append('positionIds', 'position-1');
    formData.append('positionValues', '500');
    formData.append('positionIds', 'position-2');
    formData.append('positionValues', '1250.50');

    await expect(
      createPortfolioValuationSnapshotAction(initialFormState, formData),
    ).resolves.toEqual({
      focusField: null,
      message: '2 valorisations enregistrées.',
      snapshots: [
        expect.objectContaining({
          id: 'snapshot-1',
          portfolioPositionId: 'position-1',
        }),
        expect.objectContaining({
          id: 'snapshot-2',
          portfolioPositionId: 'position-2',
        }),
      ],
      status: 'success',
      valueError: null,
    });

    expect(upsertPrismaPortfolioValuationSnapshotsMock).toHaveBeenCalledWith([
      {
        portfolioPositionId: 'position-1',
        source: 'MANUAL',
        valuedAt: new Date('2025-12-31T00:00:00.000Z'),
        value: '500',
      },
      {
        portfolioPositionId: 'position-2',
        source: 'MANUAL',
        valuedAt: new Date('2025-12-31T00:00:00.000Z'),
        value: '1250.50',
      },
    ]);
    expect(invalidatePortfolioCachesForAccountMock).toHaveBeenCalledWith({
      accountId: 'account-1',
      profile: { displayName: 'Owner', id: 'profile-1' },
    });
    expect(revalidatePathMock).not.toHaveBeenCalled();
    expect(writeServerLogMock).not.toHaveBeenCalled();
  });

  it('writes a privacy-safe slow log for long valuation creation actions', async () => {
    let currentNow = 0;
    const performanceNowSpy = jest
      .spyOn(performance, 'now')
      .mockImplementation(() => currentNow);

    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
      userId: 'user-1',
    });
    findPrismaPortfolioPositionByIdForProfileAndAccountMock.mockResolvedValue({
      assetType: 'ETF',
      id: 'position-1',
      isin: null,
      label: 'Amundi MSCI World ETF',
      symbol: 'CW8',
    });
    upsertPrismaPortfolioValuationSnapshotsMock.mockResolvedValue([
      createSnapshotRecord({
        id: 'snapshot-1',
        portfolioPositionId: 'position-1',
        positionLabel: 'Amundi MSCI World ETF',
        positionSymbol: 'CW8',
        value: '650.25',
      }),
    ]);
    recomputePortfolioAnalyticsForTouchedAccountsMock.mockImplementation(
      async () => {
        currentNow += 3_100;
        return { ok: true };
      },
    );

    try {
      const { createPortfolioValuationSnapshotAction } =
        await import('./valuation-actions');
      const formData = createValuationFormData();

      await expect(
        createPortfolioValuationSnapshotAction(initialFormState, formData),
      ).resolves.toEqual(
        expect.objectContaining({
          status: 'success',
        }),
      );
    } finally {
      performanceNowSpy.mockRestore();
    }

    expect(writeServerLogMock).toHaveBeenCalledWith({
      event: 'portfolio_valuation.create.slow',
      fields: {
        analyticsRecomputeMs: 3100,
        assertQuotaMs: 0,
        authRateLimitMs: 0,
        billingQuotaLockMs: 0,
        createSnapshotsMs: 0,
        entryCount: 1,
        loadAccountMs: 0,
        parseFormMs: 0,
        cacheInvalidationMs: 0,
        snapshotCount: 1,
        status: 'success',
        totalMs: 3100,
      },
      level: 'warn',
    });
  });

  it('blocks valuation creation when the current plan quota is reached', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
      userId: 'user-1',
    });
    assertCanCreateValuationsMock.mockResolvedValue({
      message: 'Quota de valorisations atteint.',
      ok: false,
    } as never);

    const { createPortfolioValuationSnapshotAction } =
      await import('./valuation-actions');
    const formData = createValuationFormData();

    await expect(
      createPortfolioValuationSnapshotAction(initialFormState, formData),
    ).resolves.toEqual({
      focusField: null,
      message: 'Quota de valorisations atteint.',
      status: 'error',
      valueError: null,
    });
    expect(assertCanCreateValuationsMock).toHaveBeenCalledWith('profile-1', 1);
    expect(upsertPrismaPortfolioValuationSnapshotsMock).not.toHaveBeenCalled();
  });

  it('rejects creating valuation snapshots before the account opening date', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
      userId: 'user-1',
    });

    const { createPortfolioValuationSnapshotAction } =
      await import('./valuation-actions');
    const formData = createValuationFormData();
    formData.set('valuedAt', '2025-11-30');

    await expect(
      createPortfolioValuationSnapshotAction(initialFormState, formData),
    ).resolves.toEqual({
      focusField: 'valuedAt',
      message:
        'La date de valorisation ne peut pas être antérieure à l’ouverture du compte',
      status: 'error',
      valueError: null,
    });

    expect(upsertPrismaPortfolioValuationSnapshotsMock).not.toHaveBeenCalled();
  });

  it('rejects creating valuation snapshots in the future', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
      userId: 'user-1',
    });

    const { createPortfolioValuationSnapshotAction } =
      await import('./valuation-actions');
    const formData = createValuationFormData();
    formData.set('valuedAt', '9999-12-31');

    await expect(
      createPortfolioValuationSnapshotAction(initialFormState, formData),
    ).resolves.toEqual({
      focusField: 'valuedAt',
      message: 'La date de valorisation ne peut pas être dans le futur',
      status: 'error',
      valueError: null,
    });

    expect(upsertPrismaPortfolioValuationSnapshotsMock).not.toHaveBeenCalled();
  });

  it('blocks creating valuation snapshots for an archived account', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
      userId: 'user-1',
    });
    findPrismaPortfolioPositionByIdForProfileAndAccountMock.mockResolvedValue(
      null,
    );

    const { createPortfolioValuationSnapshotAction } =
      await import('./valuation-actions');
    const formData = createValuationFormData();

    await expect(
      createPortfolioValuationSnapshotAction(initialFormState, formData),
    ).resolves.toEqual({
      focusField: 'value',
      message: 'Un des supports sélectionnés est introuvable',
      status: 'error',
      valueError: null,
    });

    expect(upsertPrismaPortfolioValuationSnapshotsMock).not.toHaveBeenCalled();
  });

  it('updates one existing valuation snapshot', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
      userId: 'user-1',
    });
    findPrismaPortfolioValuationSnapshotByIdForProfileAndAccountMock.mockResolvedValue(
      createSnapshotRecord({
        id: 'snapshot-1',
        portfolioPositionId: 'position-1',
        positionLabel: 'Amundi MSCI World ETF',
        positionSymbol: 'CW8',
        value: '500.00',
      }),
    );
    updatePrismaPortfolioValuationSnapshotMock.mockResolvedValue({
      deletedSnapshotIds: [],
      snapshot: createSnapshotRecord({
        id: 'snapshot-1',
        portfolioPositionId: 'position-1',
        positionLabel: 'Amundi MSCI World ETF',
        positionSymbol: 'CW8',
        value: '650.25',
        valuedAt: new Date('2026-01-15T00:00:00.000Z'),
      }),
    });

    const { updatePortfolioValuationSnapshotAction } =
      await import('./valuation-actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('snapshotId', 'snapshot-1');
    formData.set('valuedAt', '2026-01-15');
    formData.set('value', '650.25');

    await expect(
      updatePortfolioValuationSnapshotAction(initialFormState, formData),
    ).resolves.toEqual({
      deletedSnapshotIds: [],
      focusField: null,
      message: 'Valorisation mise à jour : Amundi MSCI World ETF.',
      snapshot: expect.objectContaining({
        id: 'snapshot-1',
        value: '650.25',
      }),
      status: 'success',
      valueError: null,
    });

    expect(updatePrismaPortfolioValuationSnapshotMock).toHaveBeenCalledWith({
      accountId: 'account-1',
      portfolioPositionId: 'position-1',
      profileId: 'profile-1',
      snapshotId: 'snapshot-1',
      valuedAt: new Date('2026-01-15T00:00:00.000Z'),
      value: '650.25',
    });
    expect(invalidatePortfolioCachesForAccountMock).toHaveBeenCalledWith({
      accountId: 'account-1',
      profile: { displayName: 'Owner', id: 'profile-1' },
    });
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it('rejects updating a valuation snapshot before the account opening date', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
      userId: 'user-1',
    });

    const { updatePortfolioValuationSnapshotAction } =
      await import('./valuation-actions');
    const formData = createValuationFormData();
    formData.set('snapshotId', 'snapshot-1');
    formData.set('valuedAt', '2025-11-30');

    await expect(
      updatePortfolioValuationSnapshotAction(initialFormState, formData),
    ).resolves.toEqual({
      focusField: 'valuedAt',
      message:
        'La date de valorisation ne peut pas être antérieure à l’ouverture du compte',
      status: 'error',
      valueError: null,
    });

    expect(updatePrismaPortfolioValuationSnapshotMock).not.toHaveBeenCalled();
  });

  it('rejects updating a valuation snapshot in the future', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
      userId: 'user-1',
    });

    const { updatePortfolioValuationSnapshotAction } =
      await import('./valuation-actions');
    const formData = createValuationFormData();
    formData.set('snapshotId', 'snapshot-1');
    formData.set('valuedAt', '9999-12-31');

    await expect(
      updatePortfolioValuationSnapshotAction(initialFormState, formData),
    ).resolves.toEqual({
      focusField: 'valuedAt',
      message: 'La date de valorisation ne peut pas être dans le futur',
      status: 'error',
      valueError: null,
    });

    expect(updatePrismaPortfolioValuationSnapshotMock).not.toHaveBeenCalled();
  });

  it('returns merged valuation ids when an update replaces another same-day snapshot', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
      userId: 'user-1',
    });
    findPrismaPortfolioValuationSnapshotByIdForProfileAndAccountMock.mockResolvedValue(
      createSnapshotRecord({
        id: 'snapshot-1',
        portfolioPositionId: 'position-1',
        positionLabel: 'Amundi MSCI World ETF',
        value: '500.00',
      }),
    );
    updatePrismaPortfolioValuationSnapshotMock.mockResolvedValue({
      deletedSnapshotIds: ['snapshot-conflict'],
      snapshot: createSnapshotRecord({
        id: 'snapshot-1',
        portfolioPositionId: 'position-1',
        positionLabel: 'Amundi MSCI World ETF',
        value: '700.25',
        valuedAt: new Date('2025-12-31T00:00:00.000Z'),
      }),
    });

    const { updatePortfolioValuationSnapshotAction } =
      await import('./valuation-actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('snapshotId', 'snapshot-1');
    formData.set('valuedAt', '2025-12-31');
    formData.set('value', '700.25');

    await expect(
      updatePortfolioValuationSnapshotAction(initialFormState, formData),
    ).resolves.toEqual({
      deletedSnapshotIds: ['snapshot-conflict'],
      focusField: null,
      message: 'Valorisation mise à jour : Amundi MSCI World ETF.',
      snapshot: expect.objectContaining({
        id: 'snapshot-1',
        value: '700.25',
      }),
      status: 'success',
      valueError: null,
    });
  });

  it('returns an error when updating an inaccessible valuation snapshot', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
      userId: 'user-1',
    });
    findPrismaPortfolioValuationSnapshotByIdForProfileAndAccountMock.mockResolvedValue(
      null,
    );

    const { updatePortfolioValuationSnapshotAction } =
      await import('./valuation-actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('snapshotId', 'snapshot-1');
    formData.set('valuedAt', '2026-01-15');
    formData.set('value', '650.25');

    await expect(
      updatePortfolioValuationSnapshotAction(initialFormState, formData),
    ).resolves.toEqual({
      focusField: null,
      message: 'Cette valorisation est introuvable',
      status: 'error',
      valueError: null,
    });

    expect(updatePrismaPortfolioValuationSnapshotMock).not.toHaveBeenCalled();
  });

  it('updates a valuation snapshot linked to an archived position', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
      userId: 'user-1',
    });
    findPrismaPortfolioValuationSnapshotByIdForProfileAndAccountMock.mockResolvedValue(
      createSnapshotRecord({
        id: 'snapshot-1',
        portfolioPositionId: 'archived-position-1',
        positionLabel: 'SCPI Corum Origin',
        positionAssetType: 'SCPI',
      }),
    );
    updatePrismaPortfolioValuationSnapshotMock.mockResolvedValue({
      deletedSnapshotIds: [],
      snapshot: createSnapshotRecord({
        id: 'snapshot-1',
        portfolioPositionId: 'archived-position-1',
        positionLabel: 'SCPI Corum Origin',
        positionAssetType: 'SCPI',
        value: '5675.00',
      }),
    });

    const { updatePortfolioValuationSnapshotAction } =
      await import('./valuation-actions');
    const formData = createValuationFormData();
    formData.set('snapshotId', 'snapshot-1');
    formData.set('value', '5675');

    await expect(
      updatePortfolioValuationSnapshotAction(initialFormState, formData),
    ).resolves.toEqual({
      deletedSnapshotIds: [],
      focusField: null,
      message: 'Valorisation mise à jour : SCPI Corum Origin.',
      snapshot: expect.objectContaining({
        id: 'snapshot-1',
        portfolioPositionId: 'archived-position-1',
        value: '5675.00',
      }),
      status: 'success',
      valueError: null,
    });

    expect(updatePrismaPortfolioValuationSnapshotMock).toHaveBeenCalledWith({
      accountId: 'account-1',
      portfolioPositionId: 'archived-position-1',
      profileId: 'profile-1',
      snapshotId: 'snapshot-1',
      valuedAt: new Date('2025-12-31T00:00:00.000Z'),
      value: '5675',
    });
    expect(invalidatePortfolioCachesForAccountMock).toHaveBeenCalledWith({
      accountId: 'account-1',
      profile: { displayName: 'Owner', id: 'profile-1' },
    });
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it('blocks editing a valuation snapshot for an archived account', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
      userId: 'user-1',
    });
    findPrismaPortfolioValuationSnapshotByIdForProfileAndAccountMock.mockResolvedValue(
      null,
    );

    const { updatePortfolioValuationSnapshotAction } =
      await import('./valuation-actions');
    const formData = createValuationFormData();
    formData.set('snapshotId', 'snapshot-1');

    await expect(
      updatePortfolioValuationSnapshotAction(initialFormState, formData),
    ).resolves.toEqual({
      focusField: null,
      message: 'Cette valorisation est introuvable',
      status: 'error',
      valueError: null,
    });

    expect(updatePrismaPortfolioValuationSnapshotMock).not.toHaveBeenCalled();
  });

  it('deletes one existing valuation snapshot', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
      userId: 'user-1',
    });
    findPrismaPortfolioValuationSnapshotByIdForProfileAndAccountMock.mockResolvedValue(
      createSnapshotRecord({
        id: 'snapshot-1',
        portfolioPositionId: 'position-1',
        positionLabel: 'Amundi MSCI World ETF',
      }),
    );
    deletePrismaPortfolioValuationSnapshotMock.mockResolvedValue(true);

    const { deletePortfolioValuationSnapshotAction } =
      await import('./valuation-actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('snapshotId', 'snapshot-1');

    await expect(
      deletePortfolioValuationSnapshotAction(initialDeleteState, formData),
    ).resolves.toEqual({
      deletedSnapshotId: 'snapshot-1',
      message: 'Valorisation supprimée : Amundi MSCI World ETF.',
      status: 'success',
    });

    expect(deletePrismaPortfolioValuationSnapshotMock).toHaveBeenCalledWith({
      accountId: 'account-1',
      profileId: 'profile-1',
      snapshotId: 'snapshot-1',
    });
    expect(invalidatePortfolioCachesForAccountMock).toHaveBeenCalledWith({
      accountId: 'account-1',
      profile: { displayName: 'Owner', id: 'profile-1' },
    });
    expect(revalidatePathMock).not.toHaveBeenCalled();
    expect(writeServerLogMock).not.toHaveBeenCalled();
  });

  it('writes a privacy-safe slow log for long valuation deletion actions', async () => {
    let currentNow = 0;
    const performanceNowSpy = jest
      .spyOn(performance, 'now')
      .mockImplementation(() => currentNow);

    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
      userId: 'user-1',
    });
    findPrismaPortfolioValuationSnapshotByIdForProfileAndAccountMock.mockResolvedValue(
      createSnapshotRecord({
        id: 'snapshot-1',
        portfolioPositionId: 'position-1',
        positionLabel: 'Amundi MSCI World ETF',
      }),
    );
    deletePrismaPortfolioValuationSnapshotMock.mockResolvedValue(true);
    recomputePortfolioAnalyticsForTouchedAccountsMock.mockImplementation(
      async () => {
        currentNow += 3_100;
        return { ok: true };
      },
    );

    try {
      const { deletePortfolioValuationSnapshotAction } =
        await import('./valuation-actions');
      const formData = new FormData();
      formData.set('accountId', 'account-1');
      formData.set('snapshotId', 'snapshot-1');

      await expect(
        deletePortfolioValuationSnapshotAction(initialDeleteState, formData),
      ).resolves.toEqual(
        expect.objectContaining({
          status: 'success',
        }),
      );
    } finally {
      performanceNowSpy.mockRestore();
    }

    expect(writeServerLogMock).toHaveBeenCalledWith({
      event: 'portfolio_valuation.delete.slow',
      fields: {
        analyticsRecomputeMs: 3100,
        authRateLimitMs: 0,
        deleteSnapshotMs: 0,
        loadSnapshotMs: 0,
        parseFormMs: 0,
        cacheInvalidationMs: 0,
        status: 'success',
        totalMs: 3100,
      },
      level: 'warn',
    });
  });

  it('returns an error when scoped valuation deletion no longer matches', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
      userId: 'user-1',
    });
    findPrismaPortfolioValuationSnapshotByIdForProfileAndAccountMock.mockResolvedValue(
      createSnapshotRecord({
        id: 'snapshot-1',
        portfolioPositionId: 'position-1',
        positionLabel: 'Amundi MSCI World ETF',
      }),
    );
    deletePrismaPortfolioValuationSnapshotMock.mockResolvedValue(false);

    const { deletePortfolioValuationSnapshotAction } =
      await import('./valuation-actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('snapshotId', 'snapshot-1');

    await expect(
      deletePortfolioValuationSnapshotAction(initialDeleteState, formData),
    ).resolves.toEqual({
      message: 'Cette valorisation est introuvable',
      status: 'error',
    });
  });

  it('returns an error when deleting an inaccessible valuation snapshot', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
      userId: 'user-1',
    });
    findPrismaPortfolioValuationSnapshotByIdForProfileAndAccountMock.mockResolvedValue(
      null,
    );

    const { deletePortfolioValuationSnapshotAction } =
      await import('./valuation-actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('snapshotId', 'snapshot-1');

    await expect(
      deletePortfolioValuationSnapshotAction(initialDeleteState, formData),
    ).resolves.toEqual({
      message: 'Cette valorisation est introuvable',
      status: 'error',
    });

    expect(deletePrismaPortfolioValuationSnapshotMock).not.toHaveBeenCalled();
  });

  it('deletes a valuation snapshot linked to an archived position', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
      userId: 'user-1',
    });
    findPrismaPortfolioValuationSnapshotByIdForProfileAndAccountMock.mockResolvedValue(
      createSnapshotRecord({
        id: 'snapshot-1',
        portfolioPositionId: 'archived-position-1',
        positionLabel: 'SCPI Corum Origin',
        positionAssetType: 'SCPI',
      }),
    );
    deletePrismaPortfolioValuationSnapshotMock.mockResolvedValue(true);

    const { deletePortfolioValuationSnapshotAction } =
      await import('./valuation-actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('snapshotId', 'snapshot-1');

    await expect(
      deletePortfolioValuationSnapshotAction(initialDeleteState, formData),
    ).resolves.toEqual({
      deletedSnapshotId: 'snapshot-1',
      message: 'Valorisation supprimée : SCPI Corum Origin.',
      status: 'success',
    });

    expect(deletePrismaPortfolioValuationSnapshotMock).toHaveBeenCalledWith({
      accountId: 'account-1',
      profileId: 'profile-1',
      snapshotId: 'snapshot-1',
    });
    expect(invalidatePortfolioCachesForAccountMock).toHaveBeenCalledWith({
      accountId: 'account-1',
      profile: { displayName: 'Owner', id: 'profile-1' },
    });
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it('blocks deleting a valuation snapshot for an archived account', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
      userId: 'user-1',
    });
    findPrismaPortfolioValuationSnapshotByIdForProfileAndAccountMock.mockResolvedValue(
      null,
    );

    const { deletePortfolioValuationSnapshotAction } =
      await import('./valuation-actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('snapshotId', 'snapshot-1');

    await expect(
      deletePortfolioValuationSnapshotAction(initialDeleteState, formData),
    ).resolves.toEqual({
      message: 'Cette valorisation est introuvable',
      status: 'error',
    });

    expect(deletePrismaPortfolioValuationSnapshotMock).not.toHaveBeenCalled();
  });
});

function createValuationFormData() {
  const formData = new FormData();
  formData.set('accountId', 'account-1');
  formData.set('valuedAt', '2025-12-31');
  formData.set('value', '650.25');
  formData.append('positionIds', 'position-1');
  formData.append('positionValues', '650.25');

  return formData;
}

function createSnapshotRecord(
  overrides: Partial<PortfolioValuationSnapshotSummary> &
    Pick<
      PortfolioValuationSnapshotSummary,
      'id' | 'portfolioPositionId' | 'positionLabel'
    >,
): PortfolioValuationSnapshotSummary {
  const valuedAt = overrides.valuedAt ?? new Date('2025-12-31T00:00:00.000Z');

  return {
    createdAt: overrides.createdAt ?? valuedAt,
    id: overrides.id,
    portfolioPositionId: overrides.portfolioPositionId,
    positionAssetType: overrides.positionAssetType ?? 'ETF',
    positionLabel: overrides.positionLabel,
    positionSymbol: overrides.positionSymbol ?? null,
    source: overrides.source ?? 'MANUAL',
    updatedAt: overrides.updatedAt ?? valuedAt,
    valuedAt,
    value: overrides.value ?? '500.00',
  };
}
