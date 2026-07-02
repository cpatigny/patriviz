import { describe, expect, it, jest } from '@jest/globals';

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_POSITION_ASSET_TYPES,
} from '@/lib/constants/portfolio';
import type { PortfolioPositionSummary } from '@/lib/types/portfolio';

import {
  ARCHIVE_PORTFOLIO_POSITION_ERRORS,
  CREATE_PORTFOLIO_POSITION_ERRORS,
  DELETE_PORTFOLIO_POSITION_ERRORS,
  UPDATE_PORTFOLIO_POSITION_ERRORS,
  archivePortfolioPosition,
  createPortfolioPosition,
  deletePortfolioPosition,
  PortfolioPositionPersistenceError,
  restorePortfolioPosition,
  updatePortfolioPosition,
  type ArchivePersistPortfolioPosition,
  type CountLinkedPortfolioValuationSnapshots,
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
        jest.fn<CountLinkedPortfolioTransactions>().mockResolvedValue(0),
        jest.fn<CountLinkedPortfolioValuationSnapshots>().mockResolvedValue(0),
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

  it('rejects an invalid asset type on creation', async () => {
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
          assetType: 'REAL_ESTATE',
          label: 'Air Liquide',
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_POSITION_ERRORS.invalidAssetType,
    });

    expect(findAccessiblePortfolioAccount).not.toHaveBeenCalled();
    expect(persistPortfolioPosition).not.toHaveBeenCalled();
  });

  it('rejects missing required metadata on creation', async () => {
    const findAccessiblePortfolioAccount =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioAccount>;
    const persistPortfolioPosition =
      jest.fn() as jest.MockedFunction<PersistPortfolioPosition>;

    findAccessiblePortfolioAccount.mockResolvedValue({
      id: 'account-id',
      kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
    });

    await expect(
      createPortfolioPosition(
        findAccessiblePortfolioAccount,
        persistPortfolioPosition,
        {
          profileId: 'profile-id',
          accountId: 'account-id',
          assetType: PORTFOLIO_POSITION_ASSET_TYPES.scpi,
          label: 'SCPI Corum Origin',
          scpiSharePrice: '1135.00',
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_POSITION_ERRORS.invalidMetadata,
    });

    expect(persistPortfolioPosition).not.toHaveBeenCalled();
  });

  it('allows SCPI metadata to stay optional inside amount-based envelopes', async () => {
    const position: PortfolioPositionSummary = {
      id: 'position-id',
      label: 'SCPI en UC',
      symbol: null,
      isin: null,
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.scpi,
      scpiSharePrice: null,
      scpiWithdrawalPrice: null,
      createdAt: new Date('2026-01-01T10:00:00.000Z'),
      updatedAt: new Date('2026-01-01T10:00:00.000Z'),
    };
    const findAccessiblePortfolioAccount =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioAccount>;
    const persistPortfolioPosition =
      jest.fn() as jest.MockedFunction<PersistPortfolioPosition>;

    findAccessiblePortfolioAccount.mockResolvedValue({
      id: 'account-id',
      kind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
    });
    persistPortfolioPosition.mockResolvedValue(position);

    await expect(
      createPortfolioPosition(
        findAccessiblePortfolioAccount,
        persistPortfolioPosition,
        {
          profileId: 'profile-id',
          accountId: 'account-id',
          assetType: PORTFOLIO_POSITION_ASSET_TYPES.scpi,
          label: 'SCPI en UC',
        },
      ),
    ).resolves.toEqual({
      ok: true,
      position,
    });
  });

  it('rejects impossible date metadata on creation', async () => {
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
          assetType: PORTFOLIO_POSITION_ASSET_TYPES.bond,
          label: 'Obligation',
          bondIssuer: 'Etat',
          bondMaturityDate: '2026-02-31',
          bondNominalValue: '1000.00',
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_POSITION_ERRORS.invalidMetadata,
    });

    expect(findAccessiblePortfolioAccount).not.toHaveBeenCalled();
    expect(persistPortfolioPosition).not.toHaveBeenCalled();
  });

  it('rejects an inaccessible account on creation', async () => {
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
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_POSITION_ERRORS.accountNotFound,
    });

    expect(persistPortfolioPosition).not.toHaveBeenCalled();
  });

  it('rejects creation when persistence can no longer access the account', async () => {
    const findAccessiblePortfolioAccount =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioAccount>;
    const persistPortfolioPosition =
      jest.fn() as jest.MockedFunction<PersistPortfolioPosition>;

    findAccessiblePortfolioAccount.mockResolvedValue({
      id: 'account-id',
      kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
    });
    persistPortfolioPosition.mockResolvedValue(null);

    await expect(
      createPortfolioPosition(
        findAccessiblePortfolioAccount,
        persistPortfolioPosition,
        {
          profileId: 'profile-id',
          accountId: 'account-id',
          assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
          label: 'Air Liquide',
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_POSITION_ERRORS.accountNotFound,
    });
  });

  it('maps a persistence-level duplicate ISIN on creation', async () => {
    const findAccessiblePortfolioAccount =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioAccount>;
    const persistPortfolioPosition =
      jest.fn() as jest.MockedFunction<PersistPortfolioPosition>;

    findAccessiblePortfolioAccount.mockResolvedValue({
      id: 'account-id',
      kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
    });
    persistPortfolioPosition.mockRejectedValue(
      new PortfolioPositionPersistenceError(
        CREATE_PORTFOLIO_POSITION_ERRORS.duplicateIsin,
      ),
    );

    await expect(
      createPortfolioPosition(
        findAccessiblePortfolioAccount,
        persistPortfolioPosition,
        {
          profileId: 'profile-id',
          accountId: 'account-id',
          assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
          label: 'Amundi World',
          isin: 'LU1681043599',
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_POSITION_ERRORS.duplicateIsin,
    });
  });

  it('rejects creating an asset type that is not available for the account kind', async () => {
    const findAccessiblePortfolioAccount =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioAccount>;
    const persistPortfolioPosition =
      jest.fn() as jest.MockedFunction<PersistPortfolioPosition>;

    findAccessiblePortfolioAccount.mockResolvedValue({
      id: 'account-id',
      kind: PORTFOLIO_ACCOUNT_KINDS.crypto,
    });

    await expect(
      createPortfolioPosition(
        findAccessiblePortfolioAccount,
        persistPortfolioPosition,
        {
          profileId: 'profile-id',
          accountId: 'account-id',
          assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
          label: 'Amundi World',
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_POSITION_ERRORS.assetTypeNotAllowedForAccount,
    });

    expect(persistPortfolioPosition).not.toHaveBeenCalled();
  });

  it('rejects adding a manual position to a single-balance account', async () => {
    const findAccessiblePortfolioAccount =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioAccount>;
    const persistPortfolioPosition =
      jest.fn() as jest.MockedFunction<PersistPortfolioPosition>;

    findAccessiblePortfolioAccount.mockResolvedValue({
      id: 'account-id',
      kind: PORTFOLIO_ACCOUNT_KINDS.livretA,
    });

    await expect(
      createPortfolioPosition(
        findAccessiblePortfolioAccount,
        persistPortfolioPosition,
        {
          profileId: 'profile-id',
          accountId: 'account-id',
          assetType: PORTFOLIO_POSITION_ASSET_TYPES.cash,
          label: 'Solde Livret A',
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_POSITION_ERRORS.singleBalancePositionAlreadyExists,
    });

    expect(persistPortfolioPosition).not.toHaveBeenCalled();
  });

  it('rejects a missing label on update', async () => {
    const findAccessiblePortfolioPosition =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioPosition>;
    const persistPortfolioPosition =
      jest.fn() as jest.MockedFunction<UpdatePersistPortfolioPosition>;

    await expect(
      updatePortfolioPosition(
        findAccessiblePortfolioPosition,
        jest.fn<CountLinkedPortfolioTransactions>().mockResolvedValue(0),
        jest.fn<CountLinkedPortfolioValuationSnapshots>().mockResolvedValue(0),
        persistPortfolioPosition,
        {
          profileId: 'profile-id',
          accountId: 'account-id',
          positionId: 'position-id',
          assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
          label: '   ',
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: UPDATE_PORTFOLIO_POSITION_ERRORS.missingLabel,
    });

    expect(findAccessiblePortfolioPosition).not.toHaveBeenCalled();
    expect(persistPortfolioPosition).not.toHaveBeenCalled();
  });

  it('rejects an invalid asset type on update', async () => {
    const findAccessiblePortfolioPosition =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioPosition>;
    const persistPortfolioPosition =
      jest.fn() as jest.MockedFunction<UpdatePersistPortfolioPosition>;

    await expect(
      updatePortfolioPosition(
        findAccessiblePortfolioPosition,
        jest.fn<CountLinkedPortfolioTransactions>().mockResolvedValue(0),
        jest.fn<CountLinkedPortfolioValuationSnapshots>().mockResolvedValue(0),
        persistPortfolioPosition,
        {
          profileId: 'profile-id',
          accountId: 'account-id',
          positionId: 'position-id',
          assetType: 'REAL_ESTATE',
          label: 'Air Liquide',
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: UPDATE_PORTFOLIO_POSITION_ERRORS.invalidAssetType,
    });

    expect(findAccessiblePortfolioPosition).not.toHaveBeenCalled();
    expect(persistPortfolioPosition).not.toHaveBeenCalled();
  });

  it('rejects missing required metadata on update', async () => {
    const findAccessiblePortfolioPosition =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioPosition>;
    const persistPortfolioPosition =
      jest.fn() as jest.MockedFunction<UpdatePersistPortfolioPosition>;

    findAccessiblePortfolioPosition.mockResolvedValue({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.bond,
      id: 'position-id',
      portfolioAccountId: 'account-id',
    });

    await expect(
      updatePortfolioPosition(
        findAccessiblePortfolioPosition,
        jest.fn<CountLinkedPortfolioTransactions>().mockResolvedValue(0),
        jest.fn<CountLinkedPortfolioValuationSnapshots>().mockResolvedValue(0),
        persistPortfolioPosition,
        {
          profileId: 'profile-id',
          accountId: 'account-id',
          positionId: 'position-id',
          assetType: PORTFOLIO_POSITION_ASSET_TYPES.bond,
          label: 'OAT 2034',
          bondIssuer: 'État français',
          bondNominalValue: '1000',
          bondCouponRate: '3.25',
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: UPDATE_PORTFOLIO_POSITION_ERRORS.invalidMetadata,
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

    findAccessiblePortfolioAccount.mockResolvedValue({
      id: 'account-id',
      kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
    });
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

    expect(persistPortfolioPosition).toHaveBeenCalledWith(
      expect.objectContaining({
        portfolioAccountId: 'account-id',
        profileId: 'profile-id',
        label: 'Air Liquide',
        assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
        symbol: 'AI',
        isin: 'FR0000120073',
      }),
    );
  });

  it('normalizes and persists type-specific metadata', async () => {
    const position: PortfolioPositionSummary = {
      id: 'position-id',
      label: 'SCPI Corum Origin',
      symbol: 'CORUM',
      isin: null,
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.scpi,
      scpiSharePrice: '1135.00',
      scpiWithdrawalPrice: '1021.50',
      createdAt: new Date('2026-01-01T10:00:00.000Z'),
      updatedAt: new Date('2026-01-01T10:00:00.000Z'),
    };
    const findAccessiblePortfolioAccount =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioAccount>;
    const persistPortfolioPosition =
      jest.fn() as jest.MockedFunction<PersistPortfolioPosition>;

    findAccessiblePortfolioAccount.mockResolvedValue({
      id: 'account-id',
      kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
    });
    persistPortfolioPosition.mockResolvedValue(position);

    await expect(
      createPortfolioPosition(
        findAccessiblePortfolioAccount,
        persistPortfolioPosition,
        {
          profileId: 'profile-id',
          accountId: 'account-id',
          assetType: PORTFOLIO_POSITION_ASSET_TYPES.scpi,
          label: '  SCPI Corum Origin  ',
          symbol: '  CORUM  ',
          scpiSharePrice: '1135.00',
          scpiWithdrawalPrice: '1021.50',
        },
      ),
    ).resolves.toEqual({
      ok: true,
      position,
    });

    expect(persistPortfolioPosition).toHaveBeenCalledWith(
      expect.objectContaining({
        portfolioAccountId: 'account-id',
        profileId: 'profile-id',
        label: 'SCPI Corum Origin',
        assetType: PORTFOLIO_POSITION_ASSET_TYPES.scpi,
        symbol: 'CORUM',
        isin: null,
        scpiSharePrice: '1135.00',
        scpiWithdrawalPrice: '1021.50',
      }),
    );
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
      accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
      id: 'position-id',
      portfolioAccountId: 'account-id',
    });
    persistPortfolioPosition.mockResolvedValue(position);

    await expect(
      updatePortfolioPosition(
        findAccessiblePortfolioPosition,
        jest.fn<CountLinkedPortfolioTransactions>().mockResolvedValue(0),
        jest.fn<CountLinkedPortfolioValuationSnapshots>().mockResolvedValue(0),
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

    expect(persistPortfolioPosition).toHaveBeenCalledWith(
      expect.objectContaining({
        positionId: 'position-id',
        portfolioAccountId: 'account-id',
        label: 'Amundi World',
        assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
        symbol: 'CW8',
        isin: 'LU1681043599',
      }),
    );
  });

  it('rejects changing the asset type when transaction history exists', async () => {
    const findAccessiblePortfolioPosition =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioPosition>;
    const countLinkedPortfolioTransactions =
      jest.fn() as jest.MockedFunction<CountLinkedPortfolioTransactions>;
    const countLinkedPortfolioValuationSnapshots =
      jest.fn() as jest.MockedFunction<CountLinkedPortfolioValuationSnapshots>;
    const persistPortfolioPosition =
      jest.fn() as jest.MockedFunction<UpdatePersistPortfolioPosition>;

    findAccessiblePortfolioPosition.mockResolvedValue({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
      id: 'position-id',
      portfolioAccountId: 'account-id',
    });
    countLinkedPortfolioTransactions.mockResolvedValue(1);
    countLinkedPortfolioValuationSnapshots.mockResolvedValue(0);

    await expect(
      updatePortfolioPosition(
        findAccessiblePortfolioPosition,
        countLinkedPortfolioTransactions,
        countLinkedPortfolioValuationSnapshots,
        persistPortfolioPosition,
        {
          profileId: 'profile-id',
          accountId: 'account-id',
          positionId: 'position-id',
          assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
          label: 'Air Liquide',
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: UPDATE_PORTFOLIO_POSITION_ERRORS.assetTypeLocked,
    });

    expect(persistPortfolioPosition).not.toHaveBeenCalled();
  });

  it('rejects updating to an asset type that is not available for the account kind', async () => {
    const findAccessiblePortfolioPosition =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioPosition>;
    const countLinkedPortfolioTransactions =
      jest.fn() as jest.MockedFunction<CountLinkedPortfolioTransactions>;
    const countLinkedPortfolioValuationSnapshots =
      jest.fn() as jest.MockedFunction<CountLinkedPortfolioValuationSnapshots>;
    const persistPortfolioPosition =
      jest.fn() as jest.MockedFunction<UpdatePersistPortfolioPosition>;

    findAccessiblePortfolioPosition.mockResolvedValue({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.crypto,
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.crypto,
      id: 'position-id',
      portfolioAccountId: 'account-id',
    });

    await expect(
      updatePortfolioPosition(
        findAccessiblePortfolioPosition,
        countLinkedPortfolioTransactions,
        countLinkedPortfolioValuationSnapshots,
        persistPortfolioPosition,
        {
          profileId: 'profile-id',
          accountId: 'account-id',
          positionId: 'position-id',
          assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
          label: 'Amundi World',
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: UPDATE_PORTFOLIO_POSITION_ERRORS.assetTypeNotAllowedForAccount,
    });

    expect(countLinkedPortfolioTransactions).not.toHaveBeenCalled();
    expect(countLinkedPortfolioValuationSnapshots).not.toHaveBeenCalled();
    expect(persistPortfolioPosition).not.toHaveBeenCalled();
  });

  it('maps a persistence-level asset type race to asset type locked', async () => {
    const findAccessiblePortfolioPosition =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioPosition>;
    const countLinkedPortfolioTransactions =
      jest.fn() as jest.MockedFunction<CountLinkedPortfolioTransactions>;
    const countLinkedPortfolioValuationSnapshots =
      jest.fn() as jest.MockedFunction<CountLinkedPortfolioValuationSnapshots>;
    const persistPortfolioPosition =
      jest.fn() as jest.MockedFunction<UpdatePersistPortfolioPosition>;

    findAccessiblePortfolioPosition.mockResolvedValue({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
      id: 'position-id',
      portfolioAccountId: 'account-id',
    });
    countLinkedPortfolioTransactions.mockResolvedValue(0);
    countLinkedPortfolioValuationSnapshots.mockResolvedValue(0);
    persistPortfolioPosition.mockRejectedValue(
      new PortfolioPositionPersistenceError(
        UPDATE_PORTFOLIO_POSITION_ERRORS.assetTypeLocked,
      ),
    );

    await expect(
      updatePortfolioPosition(
        findAccessiblePortfolioPosition,
        countLinkedPortfolioTransactions,
        countLinkedPortfolioValuationSnapshots,
        persistPortfolioPosition,
        {
          profileId: 'profile-id',
          accountId: 'account-id',
          positionId: 'position-id',
          assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
          label: 'Air Liquide',
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: UPDATE_PORTFOLIO_POSITION_ERRORS.assetTypeLocked,
    });
  });

  it('maps a persistence-level duplicate ISIN on update', async () => {
    const findAccessiblePortfolioPosition =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioPosition>;
    const countLinkedPortfolioTransactions =
      jest.fn() as jest.MockedFunction<CountLinkedPortfolioTransactions>;
    const countLinkedPortfolioValuationSnapshots =
      jest.fn() as jest.MockedFunction<CountLinkedPortfolioValuationSnapshots>;
    const persistPortfolioPosition =
      jest.fn() as jest.MockedFunction<UpdatePersistPortfolioPosition>;

    findAccessiblePortfolioPosition.mockResolvedValue({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
      id: 'position-id',
      portfolioAccountId: 'account-id',
    });
    countLinkedPortfolioTransactions.mockResolvedValue(0);
    countLinkedPortfolioValuationSnapshots.mockResolvedValue(0);
    persistPortfolioPosition.mockRejectedValue(
      new PortfolioPositionPersistenceError(
        UPDATE_PORTFOLIO_POSITION_ERRORS.duplicateIsin,
      ),
    );

    await expect(
      updatePortfolioPosition(
        findAccessiblePortfolioPosition,
        countLinkedPortfolioTransactions,
        countLinkedPortfolioValuationSnapshots,
        persistPortfolioPosition,
        {
          profileId: 'profile-id',
          accountId: 'account-id',
          positionId: 'position-id',
          assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
          label: 'Amundi World',
          isin: 'LU1681043599',
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: UPDATE_PORTFOLIO_POSITION_ERRORS.duplicateIsin,
    });
  });

  it('normalizes empty optional symbol and isin values to null', async () => {
    const createdPosition: PortfolioPositionSummary = {
      id: 'position-id',
      label: 'Amundi World',
      symbol: null,
      isin: null,
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
      createdAt: new Date('2026-01-01T10:00:00.000Z'),
      updatedAt: new Date('2026-01-01T10:00:00.000Z'),
    };
    const updatedPosition: PortfolioPositionSummary = {
      ...createdPosition,
      updatedAt: new Date('2026-01-02T10:00:00.000Z'),
    };
    const findAccessiblePortfolioAccount =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioAccount>;
    const createPersistPortfolioPosition =
      jest.fn() as jest.MockedFunction<PersistPortfolioPosition>;
    const findAccessiblePortfolioPosition =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioPosition>;
    const updatePersistPortfolioPosition =
      jest.fn() as jest.MockedFunction<UpdatePersistPortfolioPosition>;

    findAccessiblePortfolioAccount.mockResolvedValue({
      id: 'account-id',
      kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
    });
    createPersistPortfolioPosition.mockResolvedValue(createdPosition);
    findAccessiblePortfolioPosition.mockResolvedValue({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
      id: 'position-id',
      portfolioAccountId: 'account-id',
    });
    updatePersistPortfolioPosition.mockResolvedValue(updatedPosition);

    await expect(
      createPortfolioPosition(
        findAccessiblePortfolioAccount,
        createPersistPortfolioPosition,
        {
          profileId: 'profile-id',
          accountId: 'account-id',
          assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
          label: 'Amundi World',
          symbol: '   ',
          isin: '   ',
        },
      ),
    ).resolves.toEqual({
      ok: true,
      position: createdPosition,
    });

    expect(createPersistPortfolioPosition).toHaveBeenCalledWith(
      expect.objectContaining({
        portfolioAccountId: 'account-id',
        label: 'Amundi World',
        assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
        symbol: null,
        isin: null,
      }),
    );

    await expect(
      updatePortfolioPosition(
        findAccessiblePortfolioPosition,
        jest.fn<CountLinkedPortfolioTransactions>().mockResolvedValue(0),
        jest.fn<CountLinkedPortfolioValuationSnapshots>().mockResolvedValue(0),
        updatePersistPortfolioPosition,
        {
          profileId: 'profile-id',
          accountId: 'account-id',
          positionId: 'position-id',
          assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
          label: 'Amundi World',
          symbol: '   ',
          isin: '   ',
        },
      ),
    ).resolves.toEqual({
      ok: true,
      position: updatedPosition,
    });

    expect(updatePersistPortfolioPosition).toHaveBeenCalledWith(
      expect.objectContaining({
        positionId: 'position-id',
        portfolioAccountId: 'account-id',
        label: 'Amundi World',
        assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
        symbol: null,
        isin: null,
      }),
    );
  });

  it('deletes one accessible manual position', async () => {
    const findAccessiblePortfolioPosition =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioPosition>;
    const countLinkedPortfolioTransactions =
      jest.fn() as jest.MockedFunction<CountLinkedPortfolioTransactions>;
    const countLinkedPortfolioValuationSnapshots =
      jest.fn() as jest.MockedFunction<CountLinkedPortfolioValuationSnapshots>;
    const deletePersistPortfolioPosition =
      jest.fn() as jest.MockedFunction<DeletePersistPortfolioPosition>;

    findAccessiblePortfolioPosition.mockResolvedValue({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
      id: 'position-id',
      portfolioAccountId: 'account-id',
    });
    countLinkedPortfolioTransactions.mockResolvedValue(0);
    countLinkedPortfolioValuationSnapshots.mockResolvedValue(0);
    deletePersistPortfolioPosition.mockResolvedValue(true);

    await expect(
      deletePortfolioPosition(
        findAccessiblePortfolioPosition,
        countLinkedPortfolioTransactions,
        countLinkedPortfolioValuationSnapshots,
        deletePersistPortfolioPosition,
        {
          profileId: 'profile-id',
          accountId: 'account-id',
          positionId: 'position-id',
        },
      ),
    ).resolves.toEqual({ ok: true });

    expect(deletePersistPortfolioPosition).toHaveBeenCalledWith({
      accountId: 'account-id',
      positionId: 'position-id',
      profileId: 'profile-id',
    });
  });

  it('rejects deletion when transactions are still linked', async () => {
    const findAccessiblePortfolioPosition =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioPosition>;
    const countLinkedPortfolioTransactions =
      jest.fn() as jest.MockedFunction<CountLinkedPortfolioTransactions>;
    const countLinkedPortfolioValuationSnapshots =
      jest.fn() as jest.MockedFunction<CountLinkedPortfolioValuationSnapshots>;
    const deletePersistPortfolioPosition =
      jest.fn() as jest.MockedFunction<DeletePersistPortfolioPosition>;

    findAccessiblePortfolioPosition.mockResolvedValue({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
      id: 'position-id',
      portfolioAccountId: 'account-id',
    });
    countLinkedPortfolioTransactions.mockResolvedValue(1);
    countLinkedPortfolioValuationSnapshots.mockResolvedValue(0);

    await expect(
      deletePortfolioPosition(
        findAccessiblePortfolioPosition,
        countLinkedPortfolioTransactions,
        countLinkedPortfolioValuationSnapshots,
        deletePersistPortfolioPosition,
        {
          profileId: 'profile-id',
          accountId: 'account-id',
          positionId: 'position-id',
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: DELETE_PORTFOLIO_POSITION_ERRORS.linkedHistoryExists,
    });
  });

  it('rejects deletion when valuation snapshots are still linked', async () => {
    const findAccessiblePortfolioPosition =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioPosition>;
    const countLinkedPortfolioTransactions =
      jest.fn() as jest.MockedFunction<CountLinkedPortfolioTransactions>;
    const countLinkedPortfolioValuationSnapshots =
      jest.fn() as jest.MockedFunction<CountLinkedPortfolioValuationSnapshots>;
    const deletePersistPortfolioPosition =
      jest.fn() as jest.MockedFunction<DeletePersistPortfolioPosition>;

    findAccessiblePortfolioPosition.mockResolvedValue({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
      id: 'position-id',
      portfolioAccountId: 'account-id',
    });
    countLinkedPortfolioTransactions.mockResolvedValue(0);
    countLinkedPortfolioValuationSnapshots.mockResolvedValue(1);

    await expect(
      deletePortfolioPosition(
        findAccessiblePortfolioPosition,
        countLinkedPortfolioTransactions,
        countLinkedPortfolioValuationSnapshots,
        deletePersistPortfolioPosition,
        {
          profileId: 'profile-id',
          accountId: 'account-id',
          positionId: 'position-id',
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: DELETE_PORTFOLIO_POSITION_ERRORS.linkedHistoryExists,
    });

    expect(deletePersistPortfolioPosition).not.toHaveBeenCalled();
  });

  it('rejects deleting the required position of a single-balance account', async () => {
    const findAccessiblePortfolioPosition =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioPosition>;
    const countLinkedPortfolioTransactions =
      jest.fn() as jest.MockedFunction<CountLinkedPortfolioTransactions>;
    const countLinkedPortfolioValuationSnapshots =
      jest.fn() as jest.MockedFunction<CountLinkedPortfolioValuationSnapshots>;
    const deletePersistPortfolioPosition =
      jest.fn() as jest.MockedFunction<DeletePersistPortfolioPosition>;

    findAccessiblePortfolioPosition.mockResolvedValue({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.livretA,
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.cash,
      id: 'position-balance',
      portfolioAccountId: 'account-id',
    });

    await expect(
      deletePortfolioPosition(
        findAccessiblePortfolioPosition,
        countLinkedPortfolioTransactions,
        countLinkedPortfolioValuationSnapshots,
        deletePersistPortfolioPosition,
        {
          profileId: 'profile-id',
          accountId: 'account-id',
          positionId: 'position-balance',
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: DELETE_PORTFOLIO_POSITION_ERRORS.singleBalancePositionLocked,
    });

    expect(countLinkedPortfolioTransactions).not.toHaveBeenCalled();
    expect(countLinkedPortfolioValuationSnapshots).not.toHaveBeenCalled();
    expect(deletePersistPortfolioPosition).not.toHaveBeenCalled();
  });

  it('rejects deletion when the position is not accessible', async () => {
    const findAccessiblePortfolioPosition =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioPosition>;
    const countLinkedPortfolioTransactions =
      jest.fn() as jest.MockedFunction<CountLinkedPortfolioTransactions>;
    const countLinkedPortfolioValuationSnapshots =
      jest.fn() as jest.MockedFunction<CountLinkedPortfolioValuationSnapshots>;
    const deletePersistPortfolioPosition =
      jest.fn() as jest.MockedFunction<DeletePersistPortfolioPosition>;

    findAccessiblePortfolioPosition.mockResolvedValue(null);

    await expect(
      deletePortfolioPosition(
        findAccessiblePortfolioPosition,
        countLinkedPortfolioTransactions,
        countLinkedPortfolioValuationSnapshots,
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

  it('archives one accessible position', async () => {
    const archivedPosition: PortfolioPositionSummary = {
      id: 'position-id',
      label: 'Air Liquide',
      symbol: 'AI',
      isin: 'FR0000120073',
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
      isArchived: true,
      createdAt: new Date('2026-01-01T10:00:00.000Z'),
      updatedAt: new Date('2026-01-02T10:00:00.000Z'),
    };
    const findAccessiblePortfolioPosition =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioPosition>;
    const archivePersistPortfolioPosition =
      jest.fn() as jest.MockedFunction<ArchivePersistPortfolioPosition>;

    findAccessiblePortfolioPosition.mockResolvedValue({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
      id: 'position-id',
      portfolioAccountId: 'account-id',
    });
    archivePersistPortfolioPosition.mockResolvedValue(archivedPosition);

    await expect(
      archivePortfolioPosition(
        findAccessiblePortfolioPosition,
        archivePersistPortfolioPosition,
        {
          profileId: 'profile-id',
          accountId: 'account-id',
          positionId: 'position-id',
        },
      ),
    ).resolves.toEqual({
      ok: true,
      position: archivedPosition,
    });
  });

  it('restores one accessible archived position', async () => {
    const restoredPosition: PortfolioPositionSummary = {
      id: 'position-id',
      label: 'Air Liquide',
      symbol: 'AI',
      isin: 'FR0000120073',
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
      isArchived: false,
      createdAt: new Date('2026-01-01T10:00:00.000Z'),
      updatedAt: new Date('2026-01-02T10:00:00.000Z'),
    };
    const findAccessiblePortfolioPosition =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioPosition>;
    const restorePersistPortfolioPosition =
      jest.fn() as jest.MockedFunction<ArchivePersistPortfolioPosition>;

    findAccessiblePortfolioPosition.mockResolvedValue({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
      id: 'position-id',
      portfolioAccountId: 'account-id',
    });
    restorePersistPortfolioPosition.mockResolvedValue(restoredPosition);

    await expect(
      restorePortfolioPosition(
        findAccessiblePortfolioPosition,
        restorePersistPortfolioPosition,
        {
          profileId: 'profile-id',
          accountId: 'account-id',
          positionId: 'position-id',
        },
      ),
    ).resolves.toEqual({
      ok: true,
      position: restoredPosition,
    });
  });

  it('rejects archiving the required position of a single-balance account', async () => {
    const findAccessiblePortfolioPosition =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioPosition>;
    const archivePersistPortfolioPosition =
      jest.fn() as jest.MockedFunction<ArchivePersistPortfolioPosition>;

    findAccessiblePortfolioPosition.mockResolvedValue({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.livretA,
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.cash,
      id: 'position-balance',
      portfolioAccountId: 'account-id',
    });

    await expect(
      archivePortfolioPosition(
        findAccessiblePortfolioPosition,
        archivePersistPortfolioPosition,
        {
          profileId: 'profile-id',
          accountId: 'account-id',
          positionId: 'position-balance',
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: ARCHIVE_PORTFOLIO_POSITION_ERRORS.singleBalancePositionLocked,
    });

    expect(archivePersistPortfolioPosition).not.toHaveBeenCalled();
  });

  it('rejects archive when the position is not accessible', async () => {
    const findAccessiblePortfolioPosition =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioPosition>;
    const archivePersistPortfolioPosition =
      jest.fn() as jest.MockedFunction<ArchivePersistPortfolioPosition>;

    findAccessiblePortfolioPosition.mockResolvedValue(null);

    await expect(
      archivePortfolioPosition(
        findAccessiblePortfolioPosition,
        archivePersistPortfolioPosition,
        {
          profileId: 'profile-id',
          accountId: 'account-id',
          positionId: 'position-id',
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: ARCHIVE_PORTFOLIO_POSITION_ERRORS.positionNotFound,
    });

    expect(archivePersistPortfolioPosition).not.toHaveBeenCalled();
  });
});
