import { describe, expect, it, jest } from '@jest/globals';

import { PORTFOLIO_POSITION_ASSET_TYPES } from '@/lib/constants/portfolio';
import type { PortfolioPositionSummary } from '@/lib/types/portfolio';

import {
  CREATE_PORTFOLIO_POSITION_ERRORS,
  DELETE_PORTFOLIO_POSITION_ERRORS,
  UPDATE_PORTFOLIO_POSITION_ERRORS,
  createPortfolioPosition,
  deletePortfolioPosition,
  updatePortfolioPosition,
  type CountLinkedPortfolioTransactions,
  type DeletePersistPortfolioPosition,
  type FindAccessiblePortfolioAccount,
  type FindAccessiblePortfolioPosition,
  type PersistPortfolioPosition,
  type UpdatePersistPortfolioPosition,
} from './portfolio-positions';

describe('portfolio position services', () => {
  it('rejects a missing label on creation', async () => {
    const findAccessiblePortfolioAccount =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioAccount>;
    const persistPortfolioPosition =
      jest.fn() as jest.MockedFunction<PersistPortfolioPosition>;

    await expect(
      createPortfolioPosition(
        findAccessiblePortfolioAccount,
        persistPortfolioPosition,
        {
          profileId: 'profile-id',
          accountId: 'account-id',
          assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
          label: '   ',
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_POSITION_ERRORS.missingLabel,
    });

    expect(findAccessiblePortfolioAccount).not.toHaveBeenCalled();
    expect(persistPortfolioPosition).not.toHaveBeenCalled();
  });

  it('rejects a position outside the current profile on update', async () => {
    const findAccessiblePortfolioPosition =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioPosition>;
    const persistPortfolioPosition =
      jest.fn() as jest.MockedFunction<UpdatePersistPortfolioPosition>;

    findAccessiblePortfolioPosition.mockResolvedValue(null);

    await expect(
      updatePortfolioPosition(
        findAccessiblePortfolioPosition,
        persistPortfolioPosition,
        {
          profileId: 'profile-id',
          accountId: 'account-id',
          positionId: 'position-id',
          assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
          label: 'Air Liquide',
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: UPDATE_PORTFOLIO_POSITION_ERRORS.positionNotFound,
    });

    expect(persistPortfolioPosition).not.toHaveBeenCalled();
  });

  it('normalizes and persists a valid manual position on creation', async () => {
    const position: PortfolioPositionSummary = {
      id: 'position-id',
      label: 'Air Liquide',
      symbol: 'AI',
      isin: 'FR0000120073',
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
      createdAt: new Date('2026-01-01T10:00:00.000Z'),
      updatedAt: new Date('2026-01-01T10:00:00.000Z'),
    };
    const findAccessiblePortfolioAccount =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioAccount>;
    const persistPortfolioPosition =
      jest.fn() as jest.MockedFunction<PersistPortfolioPosition>;

    findAccessiblePortfolioAccount.mockResolvedValue({ id: 'account-id' });
    persistPortfolioPosition.mockResolvedValue(position);

    await expect(
      createPortfolioPosition(
        findAccessiblePortfolioAccount,
        persistPortfolioPosition,
        {
          profileId: 'profile-id',
          accountId: 'account-id',
          assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
          label: '  Air Liquide  ',
          symbol: '  AI  ',
          isin: '  fr0000120073  ',
        },
      ),
    ).resolves.toEqual({
      ok: true,
      position,
    });

    expect(persistPortfolioPosition).toHaveBeenCalledWith({
      portfolioAccountId: 'account-id',
      label: 'Air Liquide',
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
      symbol: 'AI',
      isin: 'FR0000120073',
    });
  });

  it('normalizes and persists a valid manual position on update', async () => {
    const position: PortfolioPositionSummary = {
      id: 'position-id',
      label: 'Amundi World',
      symbol: 'CW8',
      isin: 'LU1681043599',
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
      createdAt: new Date('2026-01-01T10:00:00.000Z'),
      updatedAt: new Date('2026-01-02T10:00:00.000Z'),
    };
    const findAccessiblePortfolioPosition =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioPosition>;
    const persistPortfolioPosition =
      jest.fn() as jest.MockedFunction<UpdatePersistPortfolioPosition>;

    findAccessiblePortfolioPosition.mockResolvedValue({
      id: 'position-id',
      portfolioAccountId: 'account-id',
    });
    persistPortfolioPosition.mockResolvedValue(position);

    await expect(
      updatePortfolioPosition(
        findAccessiblePortfolioPosition,
        persistPortfolioPosition,
        {
          profileId: 'profile-id',
          accountId: 'account-id',
          positionId: 'position-id',
          assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
          label: '  Amundi World  ',
          symbol: '  CW8  ',
          isin: '  lu1681043599  ',
        },
      ),
    ).resolves.toEqual({
      ok: true,
      position,
    });

    expect(persistPortfolioPosition).toHaveBeenCalledWith({
      positionId: 'position-id',
      portfolioAccountId: 'account-id',
      label: 'Amundi World',
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
      symbol: 'CW8',
      isin: 'LU1681043599',
    });
  });

  it('deletes one accessible manual position', async () => {
    const findAccessiblePortfolioPosition =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioPosition>;
    const countLinkedPortfolioTransactions =
      jest.fn() as jest.MockedFunction<CountLinkedPortfolioTransactions>;
    const deletePersistPortfolioPosition =
      jest.fn() as jest.MockedFunction<DeletePersistPortfolioPosition>;

    findAccessiblePortfolioPosition.mockResolvedValue({
      id: 'position-id',
      portfolioAccountId: 'account-id',
    });
    countLinkedPortfolioTransactions.mockResolvedValue(0);

    await expect(
      deletePortfolioPosition(
        findAccessiblePortfolioPosition,
        countLinkedPortfolioTransactions,
        deletePersistPortfolioPosition,
        {
          profileId: 'profile-id',
          accountId: 'account-id',
          positionId: 'position-id',
        },
      ),
    ).resolves.toEqual({ ok: true });

    expect(deletePersistPortfolioPosition).toHaveBeenCalledWith('position-id');
  });

  it('rejects deletion when transactions are still linked', async () => {
    const findAccessiblePortfolioPosition =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioPosition>;
    const countLinkedPortfolioTransactions =
      jest.fn() as jest.MockedFunction<CountLinkedPortfolioTransactions>;
    const deletePersistPortfolioPosition =
      jest.fn() as jest.MockedFunction<DeletePersistPortfolioPosition>;

    findAccessiblePortfolioPosition.mockResolvedValue({
      id: 'position-id',
      portfolioAccountId: 'account-id',
    });
    countLinkedPortfolioTransactions.mockResolvedValue(1);

    await expect(
      deletePortfolioPosition(
        findAccessiblePortfolioPosition,
        countLinkedPortfolioTransactions,
        deletePersistPortfolioPosition,
        {
          profileId: 'profile-id',
          accountId: 'account-id',
          positionId: 'position-id',
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: DELETE_PORTFOLIO_POSITION_ERRORS.linkedTransactionsExist,
    });
  });

  it('rejects deletion when the position is not accessible', async () => {
    const findAccessiblePortfolioPosition =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioPosition>;
    const countLinkedPortfolioTransactions =
      jest.fn() as jest.MockedFunction<CountLinkedPortfolioTransactions>;
    const deletePersistPortfolioPosition =
      jest.fn() as jest.MockedFunction<DeletePersistPortfolioPosition>;

    findAccessiblePortfolioPosition.mockResolvedValue(null);

    await expect(
      deletePortfolioPosition(
        findAccessiblePortfolioPosition,
        countLinkedPortfolioTransactions,
        deletePersistPortfolioPosition,
        {
          profileId: 'profile-id',
          accountId: 'account-id',
          positionId: 'position-id',
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: DELETE_PORTFOLIO_POSITION_ERRORS.positionNotFound,
    });
  });
});
