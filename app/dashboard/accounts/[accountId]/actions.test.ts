/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { PORTFOLIO_POSITION_ASSET_TYPES } from '@/lib/constants/portfolio';
import type {
  PortfolioAccountDetail,
  PortfolioPositionSummary,
} from '@/lib/types/portfolio';

import type {
  DeletePortfolioPositionState,
  PortfolioPositionFormState,
} from './actions';

type GetCurrentProfileMock = () => Promise<{
  email: string;
  profile: { displayName: string | null; id: string };
  userId: string;
} | null>;

type FindPrismaPortfolioAccountByIdForProfileMock = (
  profileId: string,
  accountId: string,
) => Promise<PortfolioAccountDetail | null>;

type FindPrismaPortfolioPositionByIdForProfileAndAccountMock = (
  profileId: string,
  accountId: string,
  positionId: string,
) => Promise<{ id: string; portfolioAccountId: string } | null>;

type CreatePrismaPortfolioPositionMock = (input: {
  assetType: string;
  isin: string | null;
  label: string;
  portfolioAccountId: string;
  quantity: string;
  symbol: string | null;
}) => Promise<PortfolioPositionSummary>;

type UpdatePrismaPortfolioPositionMock = (input: {
  assetType: string;
  isin: string | null;
  label: string;
  portfolioAccountId: string;
  positionId: string;
  quantity: string;
  symbol: string | null;
}) => Promise<PortfolioPositionSummary>;

type DeletePrismaPortfolioPositionMock = (positionId: string) => Promise<void>;

type RefreshMock = () => void;

const getCurrentProfileMock =
  jest.fn() as jest.MockedFunction<GetCurrentProfileMock>;
const findPrismaPortfolioAccountByIdForProfileMock =
  jest.fn() as jest.MockedFunction<FindPrismaPortfolioAccountByIdForProfileMock>;
const findPrismaPortfolioPositionByIdForProfileAndAccountMock =
  jest.fn() as jest.MockedFunction<FindPrismaPortfolioPositionByIdForProfileAndAccountMock>;
const createPrismaPortfolioPositionMock =
  jest.fn() as jest.MockedFunction<CreatePrismaPortfolioPositionMock>;
const updatePrismaPortfolioPositionMock =
  jest.fn() as jest.MockedFunction<UpdatePrismaPortfolioPositionMock>;
const deletePrismaPortfolioPositionMock =
  jest.fn() as jest.MockedFunction<DeletePrismaPortfolioPositionMock>;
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
  deletePrismaPortfolioPosition: deletePrismaPortfolioPositionMock,
  findPrismaPortfolioPositionByIdForProfileAndAccount:
    findPrismaPortfolioPositionByIdForProfileAndAccountMock,
  updatePrismaPortfolioPosition: updatePrismaPortfolioPositionMock,
}));

jest.mock('next/cache', () => ({
  refresh: refreshMock,
}));

describe('portfolio position actions', () => {
  const initialFormState: PortfolioPositionFormState = {
    focusField: null,
    labelError: null,
    message: null,
    quantityError: null,
    status: 'idle',
  };
  const initialDeleteState: DeletePortfolioPositionState = {
    message: null,
    status: 'idle',
  };

  beforeEach(() => {
    getCurrentProfileMock.mockReset();
    findPrismaPortfolioAccountByIdForProfileMock.mockReset();
    findPrismaPortfolioPositionByIdForProfileAndAccountMock.mockReset();
    createPrismaPortfolioPositionMock.mockReset();
    updatePrismaPortfolioPositionMock.mockReset();
    deletePrismaPortfolioPositionMock.mockReset();
    refreshMock.mockReset();
  });

  it('returns a schema validation error when quantity is invalid on create', async () => {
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
      createPortfolioPositionAction(initialFormState, formData),
    ).resolves.toEqual({
      focusField: 'quantity',
      labelError: null,
      message: 'La quantité doit être supérieure à 0',
      quantityError: 'La quantité doit être supérieure à 0',
      status: 'error',
    });
  });

  it('returns a success state after updating a valid position', async () => {
    getCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: {
        displayName: 'Owner',
        id: 'profile-1',
      },
      userId: 'user-1',
    });
    findPrismaPortfolioPositionByIdForProfileAndAccountMock.mockResolvedValue({
      id: 'position-1',
      portfolioAccountId: 'account-1',
    });
    updatePrismaPortfolioPositionMock.mockResolvedValue({
      id: 'position-1',
      label: 'Amundi World',
      symbol: 'CW8',
      isin: 'LU1681043599',
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
      quantity: '8',
      createdAt: new Date('2026-01-01T10:00:00.000Z'),
      updatedAt: new Date('2026-01-02T10:00:00.000Z'),
    });

    const { updatePortfolioPositionAction } = await import('./actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('positionId', 'position-1');
    formData.set('label', 'Amundi World');
    formData.set('assetType', PORTFOLIO_POSITION_ASSET_TYPES.etf);
    formData.set('quantity', '8');
    formData.set('symbol', 'CW8');
    formData.set('isin', 'lu1681043599');

    await expect(
      updatePortfolioPositionAction(initialFormState, formData),
    ).resolves.toEqual({
      focusField: null,
      labelError: null,
      message: 'Position mise à jour : Amundi World.',
      quantityError: null,
      status: 'success',
    });

    expect(updatePrismaPortfolioPositionMock).toHaveBeenCalledWith({
      positionId: 'position-1',
      portfolioAccountId: 'account-1',
      label: 'Amundi World',
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
      quantity: '8',
      symbol: 'CW8',
      isin: 'LU1681043599',
    });
    expect(refreshMock).toHaveBeenCalled();
  });

  it('returns an error when the edited position is not accessible', async () => {
    getCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: {
        displayName: 'Owner',
        id: 'profile-1',
      },
      userId: 'user-1',
    });
    findPrismaPortfolioPositionByIdForProfileAndAccountMock.mockResolvedValue(
      null,
    );

    const { updatePortfolioPositionAction } = await import('./actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('positionId', 'position-1');
    formData.set('label', 'Amundi World');
    formData.set('assetType', PORTFOLIO_POSITION_ASSET_TYPES.etf);
    formData.set('quantity', '8');

    await expect(
      updatePortfolioPositionAction(initialFormState, formData),
    ).resolves.toEqual({
      focusField: null,
      labelError: null,
      message: 'Cette position est introuvable',
      quantityError: null,
      status: 'error',
    });
  });

  it('returns a success state after deleting an accessible position', async () => {
    getCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: {
        displayName: 'Owner',
        id: 'profile-1',
      },
      userId: 'user-1',
    });
    findPrismaPortfolioPositionByIdForProfileAndAccountMock.mockResolvedValue({
      id: 'position-1',
      portfolioAccountId: 'account-1',
    });

    const { deletePortfolioPositionAction } = await import('./actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('positionId', 'position-1');

    await expect(
      deletePortfolioPositionAction(initialDeleteState, formData),
    ).resolves.toEqual({
      message: 'Position supprimée',
      status: 'success',
    });

    expect(deletePrismaPortfolioPositionMock).toHaveBeenCalledWith(
      'position-1',
    );
    expect(refreshMock).toHaveBeenCalled();
  });
});
