/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import type { PortfolioValuationSnapshotSummary } from '@/lib/types/portfolio';

import type { PortfolioValuationFormState } from './portfolio-valuation-form-state';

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

type CreatePrismaPortfolioValuationSnapshotMock = (input: {
  portfolioPositionId: string;
  source: 'MANUAL';
  valuedAt: Date;
  value: string;
}) => Promise<PortfolioValuationSnapshotSummary>;

type RefreshMock = () => void;

const requireCurrentProfileMock =
  jest.fn() as jest.MockedFunction<RequireCurrentProfileMock>;
const findPrismaPortfolioPositionByIdForProfileAndAccountMock =
  jest.fn() as jest.MockedFunction<FindPrismaPortfolioPositionByIdForProfileAndAccountMock>;
const createPrismaPortfolioValuationSnapshotMock =
  jest.fn() as jest.MockedFunction<CreatePrismaPortfolioValuationSnapshotMock>;
const refreshMock = jest.fn() as jest.MockedFunction<RefreshMock>;

jest.mock('@/lib/auth/profile-runtime', () => ({
  requireCurrentProfile: requireCurrentProfileMock,
}));

jest.mock('@/lib/portfolio/portfolio-position-repository', () => ({
  findPrismaPortfolioPositionByIdForProfileAndAccount:
    findPrismaPortfolioPositionByIdForProfileAndAccountMock,
}));

jest.mock('@/lib/portfolio/portfolio-valuation-repository', () => ({
  createPrismaPortfolioValuationSnapshot:
    createPrismaPortfolioValuationSnapshotMock,
}));

jest.mock('next/cache', () => ({
  refresh: refreshMock,
}));

describe('portfolio valuation actions', () => {
  const initialFormState: PortfolioValuationFormState = {
    focusField: null,
    message: null,
    status: 'idle',
    valueError: null,
  };

  beforeEach(() => {
    requireCurrentProfileMock.mockReset();
    findPrismaPortfolioPositionByIdForProfileAndAccountMock.mockReset();
    createPrismaPortfolioValuationSnapshotMock.mockReset();
    refreshMock.mockReset();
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
    createPrismaPortfolioValuationSnapshotMock
      .mockResolvedValueOnce({
        id: 'snapshot-1',
        portfolioPositionId: 'position-1',
        positionAssetType: 'ETF',
        positionLabel: 'Amundi MSCI World ETF',
        positionSymbol: 'CW8',
        source: 'MANUAL',
        value: '500.00',
        valuedAt: new Date('2025-12-31T00:00:00.000Z'),
        createdAt: new Date('2025-12-31T10:00:00.000Z'),
        updatedAt: new Date('2025-12-31T10:00:00.000Z'),
      })
      .mockResolvedValueOnce({
        id: 'snapshot-2',
        portfolioPositionId: 'position-2',
        positionAssetType: 'ETF',
        positionLabel: 'Air Liquide',
        positionSymbol: 'AI',
        source: 'MANUAL',
        value: '1250.50',
        valuedAt: new Date('2025-12-31T00:00:00.000Z'),
        createdAt: new Date('2025-12-31T10:00:00.000Z'),
        updatedAt: new Date('2025-12-31T10:00:00.000Z'),
      });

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
      message: '2 valorisations ajoutées.',
      status: 'success',
      valueError: null,
    });

    expect(createPrismaPortfolioValuationSnapshotMock).toHaveBeenNthCalledWith(
      1,
      {
        portfolioPositionId: 'position-1',
        source: 'MANUAL',
        valuedAt: new Date('2025-12-31T00:00:00.000Z'),
        value: '500',
      },
    );
    expect(createPrismaPortfolioValuationSnapshotMock).toHaveBeenNthCalledWith(
      2,
      {
        portfolioPositionId: 'position-2',
        source: 'MANUAL',
        valuedAt: new Date('2025-12-31T00:00:00.000Z'),
        value: '1250.50',
      },
    );
    expect(refreshMock).toHaveBeenCalled();
  });
});
