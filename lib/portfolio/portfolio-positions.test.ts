import { describe, expect, it, jest } from '@jest/globals';

import { PORTFOLIO_POSITION_ASSET_TYPES } from '@/lib/constants/portfolio';
import type { PortfolioPositionSummary } from '@/lib/types/portfolio';

import {
  CREATE_PORTFOLIO_POSITION_ERRORS,
  createPortfolioPosition,
  type FindAccessiblePortfolioAccount,
  type PersistPortfolioPosition,
} from './portfolio-positions';

describe('createPortfolioPosition', () => {
  it('rejects a missing label', async () => {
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
          quantity: '10',
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_POSITION_ERRORS.missingLabel,
    });

    expect(findAccessiblePortfolioAccount).not.toHaveBeenCalled();
    expect(persistPortfolioPosition).not.toHaveBeenCalled();
  });

  it('rejects an invalid quantity', async () => {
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
          label: 'Air Liquide',
          quantity: '0',
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_POSITION_ERRORS.invalidQuantity,
    });

    expect(findAccessiblePortfolioAccount).not.toHaveBeenCalled();
    expect(persistPortfolioPosition).not.toHaveBeenCalled();
  });

  it('rejects an account outside the current profile', async () => {
    const findAccessiblePortfolioAccount =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioAccount>;
    const persistPortfolioPosition =
      jest.fn() as jest.MockedFunction<PersistPortfolioPosition>;

    findAccessiblePortfolioAccount.mockResolvedValue(null);

    await expect(
      createPortfolioPosition(
        findAccessiblePortfolioAccount,
        persistPortfolioPosition,
        {
          profileId: 'profile-id',
          accountId: 'account-id',
          assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
          label: 'Air Liquide',
          quantity: '10',
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_POSITION_ERRORS.accountNotFound,
    });

    expect(findAccessiblePortfolioAccount).toHaveBeenCalledWith(
      'profile-id',
      'account-id',
    );
    expect(persistPortfolioPosition).not.toHaveBeenCalled();
  });

  it('normalizes and persists a valid manual position', async () => {
    const position: PortfolioPositionSummary = {
      id: 'position-id',
      label: 'Air Liquide',
      symbol: 'AI',
      isin: 'FR0000120073',
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
      quantity: '12.5',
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
          quantity: ' 12.5 ',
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
      quantity: '12.5',
      symbol: 'AI',
      isin: 'FR0000120073',
    });
  });
});
