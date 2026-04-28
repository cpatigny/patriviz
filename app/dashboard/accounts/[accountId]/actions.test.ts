/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { PORTFOLIO_POSITION_ASSET_TYPES } from '@/lib/constants/portfolio';
import type {
  PortfolioAccountDetail,
  PortfolioPositionSummary,
} from '@/lib/types/portfolio';

import type { CreatePortfolioPositionState } from './actions';

type GetCurrentProfileMock = () => Promise<{
  email: string;
  profile: { displayName: string | null; id: string };
  userId: string;
} | null>;

type FindPrismaPortfolioAccountByIdForProfileMock = (
  profileId: string,
  accountId: string,
) => Promise<PortfolioAccountDetail | null>;

type CreatePrismaPortfolioPositionMock = (input: {
  assetType: string;
  isin: string | null;
  label: string;
  portfolioAccountId: string;
  quantity: string;
  symbol: string | null;
}) => Promise<PortfolioPositionSummary>;

type RefreshMock = () => void;

const getCurrentProfileMock =
  jest.fn() as jest.MockedFunction<GetCurrentProfileMock>;
const findPrismaPortfolioAccountByIdForProfileMock =
  jest.fn() as jest.MockedFunction<FindPrismaPortfolioAccountByIdForProfileMock>;
const createPrismaPortfolioPositionMock =
  jest.fn() as jest.MockedFunction<CreatePrismaPortfolioPositionMock>;
const refreshMock = jest.fn() as jest.MockedFunction<RefreshMock>;

jest.mock('@/lib/auth/profile-runtime', () => ({
  getCurrentProfile: getCurrentProfileMock,
}));

jest.mock('@/lib/portfolio/portfolio-account-repository', () => ({
  findPrismaPortfolioAccountByIdForProfile:
    findPrismaPortfolioAccountByIdForProfileMock,
}));

jest.mock('@/lib/portfolio/portfolio-position-repository', () => ({
  createPrismaPortfolioPosition: createPrismaPortfolioPositionMock,
}));

jest.mock('next/cache', () => ({
  refresh: refreshMock,
}));

describe('portfolio position actions', () => {
  const initialState: CreatePortfolioPositionState = {
    focusField: null,
    labelError: null,
    message: null,
    quantityError: null,
    status: 'idle',
  };

  beforeEach(() => {
    getCurrentProfileMock.mockReset();
    findPrismaPortfolioAccountByIdForProfileMock.mockReset();
    createPrismaPortfolioPositionMock.mockReset();
    refreshMock.mockReset();
  });

  it('returns a schema validation error when quantity is invalid', async () => {
    getCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: {
        displayName: 'Owner',
        id: 'profile-1',
      },
      userId: 'user-1',
    });

    const { createPortfolioPositionAction } = await import('./actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('label', 'Air Liquide');
    formData.set('assetType', PORTFOLIO_POSITION_ASSET_TYPES.stock);
    formData.set('quantity', '0');

    await expect(
      createPortfolioPositionAction(initialState, formData),
    ).resolves.toEqual({
      focusField: 'quantity',
      labelError: null,
      message: 'La quantité doit être supérieure à 0',
      quantityError: 'La quantité doit être supérieure à 0',
      status: 'error',
    });

    expect(findPrismaPortfolioAccountByIdForProfileMock).not.toHaveBeenCalled();
    expect(createPrismaPortfolioPositionMock).not.toHaveBeenCalled();
    expect(refreshMock).not.toHaveBeenCalled();
  });

  it('returns an account-level error when the account is not accessible', async () => {
    getCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: {
        displayName: 'Owner',
        id: 'profile-1',
      },
      userId: 'user-1',
    });
    findPrismaPortfolioAccountByIdForProfileMock.mockResolvedValue(null);

    const { createPortfolioPositionAction } = await import('./actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('label', 'Air Liquide');
    formData.set('assetType', PORTFOLIO_POSITION_ASSET_TYPES.stock);
    formData.set('quantity', '10');

    await expect(
      createPortfolioPositionAction(initialState, formData),
    ).resolves.toEqual({
      focusField: null,
      labelError: null,
      message: 'Ce compte d’investissement est introuvable',
      quantityError: null,
      status: 'error',
    });

    expect(createPrismaPortfolioPositionMock).not.toHaveBeenCalled();
    expect(refreshMock).not.toHaveBeenCalled();
  });

  it('returns a success state after persisting a valid position', async () => {
    getCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: {
        displayName: 'Owner',
        id: 'profile-1',
      },
      userId: 'user-1',
    });
    findPrismaPortfolioAccountByIdForProfileMock.mockResolvedValue({
      id: 'account-1',
      name: 'PEA principal',
      kind: 'PEA',
      institution: 'Boursobank',
      currency: 'EUR',
      isArchived: false,
      createdAt: new Date('2026-01-01T10:00:00.000Z'),
      updatedAt: new Date('2026-01-01T10:00:00.000Z'),
    });
    createPrismaPortfolioPositionMock.mockResolvedValue({
      id: 'position-1',
      label: 'Air Liquide',
      symbol: 'AI',
      isin: 'FR0000120073',
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
      quantity: '12.5',
      createdAt: new Date('2026-01-01T10:00:00.000Z'),
      updatedAt: new Date('2026-01-01T10:00:00.000Z'),
    });

    const { createPortfolioPositionAction } = await import('./actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('label', 'Air Liquide');
    formData.set('assetType', PORTFOLIO_POSITION_ASSET_TYPES.stock);
    formData.set('quantity', '12.5');
    formData.set('symbol', 'AI');
    formData.set('isin', 'fr0000120073');

    await expect(
      createPortfolioPositionAction(initialState, formData),
    ).resolves.toEqual({
      focusField: null,
      labelError: null,
      message: 'Position ajoutée : Air Liquide.',
      quantityError: null,
      status: 'success',
    });

    expect(createPrismaPortfolioPositionMock).toHaveBeenCalledWith({
      portfolioAccountId: 'account-1',
      label: 'Air Liquide',
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
      quantity: '12.5',
      symbol: 'AI',
      isin: 'FR0000120073',
    });
    expect(refreshMock).toHaveBeenCalled();
  });
});
