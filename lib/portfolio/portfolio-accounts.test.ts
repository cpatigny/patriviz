import { describe, expect, it, jest } from '@jest/globals';

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
import type { PortfolioAccountSummary } from '@/lib/types/portfolio';
import { getTodayDateOnlyString } from '@/lib/validation/date-only';

import {
  ARCHIVE_PORTFOLIO_ACCOUNT_ERRORS,
  CREATE_PORTFOLIO_ACCOUNT_ERRORS,
  DELETE_PORTFOLIO_ACCOUNT_ERRORS,
  RESTORE_PORTFOLIO_ACCOUNT_ERRORS,
  UPDATE_PORTFOLIO_ACCOUNT_ERRORS,
  PortfolioAccountPersistenceError,
  archivePortfolioAccount,
  countDeletableAccountBlockingPositions,
  createPortfolioAccount,
  deletePortfolioAccount,
  restorePortfolioAccount,
  updatePortfolioAccount,
  type ArchivePersistPortfolioAccount,
  type CountPortfolioAccountDeletionBlockingData,
  type CountPortfolioAccountLinkedData,
  type DeletePersistPortfolioAccount,
  type FindAccessiblePortfolioAccount,
  type FindDeletablePortfolioAccount,
  type FindEarliestPortfolioAccountHistoricalDataDate,
  type PersistPortfolioAccount,
  type RestorePersistPortfolioAccount,
  type UpdatePersistPortfolioAccount,
} from './portfolio-accounts';

describe('portfolio account services', () => {
  const accountOpenedAt = new Date('2021-04-12T00:00:00.000Z');
  const findNoHistoricalData = jest.fn(
    async () => null,
  ) as jest.MockedFunction<FindEarliestPortfolioAccountHistoricalDataDate>;

  it('rejects a missing name on creation', async () => {
    const persistPortfolioAccount =
      jest.fn() as jest.MockedFunction<PersistPortfolioAccount>;

    await expect(
      createPortfolioAccount(persistPortfolioAccount, {
        profileId: 'profile-id',
        kind: PORTFOLIO_ACCOUNT_KINDS.pea,
        name: '   ',
      }),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_ACCOUNT_ERRORS.missingName,
    });
  });

  it('rejects an invalid account kind on creation', async () => {
    const persistPortfolioAccount =
      jest.fn() as jest.MockedFunction<PersistPortfolioAccount>;

    await expect(
      createPortfolioAccount(persistPortfolioAccount, {
        profileId: 'profile-id',
        kind: 'BANK_TERM_DEPOSIT',
        name: 'PEA principal',
      }),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_ACCOUNT_ERRORS.invalidKind,
    });
  });

  it('rejects a missing account opening date on creation', async () => {
    const persistPortfolioAccount =
      jest.fn() as jest.MockedFunction<PersistPortfolioAccount>;

    await expect(
      createPortfolioAccount(persistPortfolioAccount, {
        profileId: 'profile-id',
        kind: PORTFOLIO_ACCOUNT_KINDS.pea,
        name: 'PEA principal',
      }),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_ACCOUNT_ERRORS.invalidOpenedAt,
    });
  });

  it('rejects a missing account opening date on update', async () => {
    const findAccessiblePortfolioAccount =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioAccount>;
    const persistPortfolioAccount =
      jest.fn() as jest.MockedFunction<UpdatePersistPortfolioAccount>;
    const countPortfolioAccountLinkedData =
      jest.fn() as jest.MockedFunction<CountPortfolioAccountLinkedData>;

    await expect(
      updatePortfolioAccount(
        findAccessiblePortfolioAccount,
        countPortfolioAccountLinkedData,
        findNoHistoricalData,
        persistPortfolioAccount,
        {
          profileId: 'profile-id',
          accountId: 'account-id',
          kind: PORTFOLIO_ACCOUNT_KINDS.pea,
          name: 'PEA principal',
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: UPDATE_PORTFOLIO_ACCOUNT_ERRORS.invalidOpenedAt,
    });
  });

  it.each([
    PORTFOLIO_ACCOUNT_KINDS.per,
    PORTFOLIO_ACCOUNT_KINDS.pee,
    PORTFOLIO_ACCOUNT_KINDS.perco,
    PORTFOLIO_ACCOUNT_KINDS.livretA,
    PORTFOLIO_ACCOUNT_KINDS.ldds,
    PORTFOLIO_ACCOUNT_KINDS.lep,
    PORTFOLIO_ACCOUNT_KINDS.pel,
    PORTFOLIO_ACCOUNT_KINDS.cel,
    PORTFOLIO_ACCOUNT_KINDS.bankSavingsOther,
  ])('creates a valid %s account', async (kind) => {
    const account: PortfolioAccountSummary = {
      id: 'account-id',
      name: 'Compte retraite',
      kind,
      institution: null,
      openedAt: accountOpenedAt,
      currency: 'EUR',
      isArchived: false,
      perContributionDeductibility: null,
      taxExitMode: null,
      createdAt: new Date('2026-01-01T10:00:00.000Z'),
      updatedAt: new Date('2026-01-01T10:00:00.000Z'),
    };
    const persistPortfolioAccount =
      jest.fn() as jest.MockedFunction<PersistPortfolioAccount>;
    persistPortfolioAccount.mockResolvedValue(account);

    await expect(
      createPortfolioAccount(persistPortfolioAccount, {
        profileId: 'profile-id',
        kind,
        name: 'Compte retraite',
        openedAt: '2021-04-12',
      }),
    ).resolves.toEqual({
      ok: true,
      account,
    });
  });

  it('normalizes and persists a valid portfolio account on creation', async () => {
    const account: PortfolioAccountSummary = {
      id: 'account-id',
      name: 'PEA principal',
      kind: PORTFOLIO_ACCOUNT_KINDS.pea,
      institution: 'Boursobank',
      openedAt: new Date('2021-04-12T00:00:00.000Z'),
      currency: 'EUR',
      isArchived: false,
      perContributionDeductibility: null,
      taxExitMode: null,
      createdAt: new Date('2026-01-01T10:00:00.000Z'),
      updatedAt: new Date('2026-01-01T10:00:00.000Z'),
    };
    const persistPortfolioAccount =
      jest.fn() as jest.MockedFunction<PersistPortfolioAccount>;
    persistPortfolioAccount.mockResolvedValue(account);

    await expect(
      createPortfolioAccount(persistPortfolioAccount, {
        profileId: 'profile-id',
        kind: PORTFOLIO_ACCOUNT_KINDS.pea,
        name: '  PEA principal  ',
        institution: '  Boursobank  ',
        openedAt: '2021-04-12',
      }),
    ).resolves.toEqual({
      ok: true,
      account,
    });

    expect(persistPortfolioAccount).toHaveBeenCalledWith({
      profileId: 'profile-id',
      name: 'PEA principal',
      kind: PORTFOLIO_ACCOUNT_KINDS.pea,
      institution: 'Boursobank',
      openedAt: new Date('2021-04-12T00:00:00.000Z'),
      currency: 'EUR',
      termDepositContract: null,
    });
  });

  it('rejects a term deposit account without contract conditions on creation', async () => {
    const persistPortfolioAccount =
      jest.fn() as jest.MockedFunction<PersistPortfolioAccount>;

    await expect(
      createPortfolioAccount(persistPortfolioAccount, {
        profileId: 'profile-id',
        kind: PORTFOLIO_ACCOUNT_KINDS.termDeposit,
        name: 'Compte à terme',
        openedAt: '2026-01-15',
      }),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_ACCOUNT_ERRORS.invalidTermDepositContract,
    });
    expect(persistPortfolioAccount).not.toHaveBeenCalled();
  });

  it('normalizes and persists a valid term deposit contract on creation', async () => {
    const account: PortfolioAccountSummary = {
      id: 'account-id',
      name: 'Compte à terme',
      kind: PORTFOLIO_ACCOUNT_KINDS.termDeposit,
      institution: 'Banque',
      openedAt: accountOpenedAt,
      currency: 'EUR',
      isArchived: false,
      perContributionDeductibility: null,
      taxExitMode: null,
      createdAt: new Date('2026-01-01T10:00:00.000Z'),
      updatedAt: new Date('2026-01-01T10:00:00.000Z'),
      termDepositContract: {
        annualGrossRateBps: 325,
        earlyWithdrawalTerms: 'Conditions banque.',
        interestPaymentDetails: null,
        interestPaymentFrequency: 'AT_MATURITY',
        maturityDate: new Date('2028-01-15T00:00:00.000Z'),
        principalAmount: '10000.00',
      },
    };
    const persistPortfolioAccount =
      jest.fn() as jest.MockedFunction<PersistPortfolioAccount>;
    persistPortfolioAccount.mockResolvedValue(account);

    await expect(
      createPortfolioAccount(persistPortfolioAccount, {
        profileId: 'profile-id',
        kind: PORTFOLIO_ACCOUNT_KINDS.termDeposit,
        name: 'Compte à terme',
        institution: 'Banque',
        openedAt: '2026-01-15',
        termDepositContract: {
          annualGrossRateBps: 325,
          earlyWithdrawalTerms: '  Conditions banque.  ',
          interestPaymentDetails: null,
          interestPaymentFrequency: 'AT_MATURITY',
          maturityDate: '2028-01-15',
          principalAmount: '10000.00',
        },
      }),
    ).resolves.toEqual({
      ok: true,
      account,
    });

    expect(persistPortfolioAccount).toHaveBeenCalledWith({
      profileId: 'profile-id',
      name: 'Compte à terme',
      kind: PORTFOLIO_ACCOUNT_KINDS.termDeposit,
      institution: 'Banque',
      openedAt: new Date('2026-01-15T00:00:00.000Z'),
      currency: 'EUR',
      termDepositContract: {
        annualGrossRateBps: 325,
        earlyWithdrawalTerms: 'Conditions banque.',
        interestPaymentDetails: null,
        interestPaymentFrequency: 'AT_MATURITY',
        maturityDate: new Date('2028-01-15T00:00:00.000Z'),
        principalAmount: '10000.00',
      },
    });
  });

  it('rejects an inaccessible account on update', async () => {
    const findAccessiblePortfolioAccount =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioAccount>;
    const persistPortfolioAccount =
      jest.fn() as jest.MockedFunction<UpdatePersistPortfolioAccount>;
    const countPortfolioAccountLinkedData =
      jest.fn() as jest.MockedFunction<CountPortfolioAccountLinkedData>;

    findAccessiblePortfolioAccount.mockResolvedValue(null);

    await expect(
      updatePortfolioAccount(
        findAccessiblePortfolioAccount,
        countPortfolioAccountLinkedData,
        findNoHistoricalData,
        persistPortfolioAccount,
        {
          profileId: 'profile-id',
          accountId: 'account-id',
          kind: PORTFOLIO_ACCOUNT_KINDS.pea,
          name: 'PEA principal',
          openedAt: '2021-04-12',
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: UPDATE_PORTFOLIO_ACCOUNT_ERRORS.accountNotFound,
    });
  });

  it('rejects a missing name on update', async () => {
    const findAccessiblePortfolioAccount =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioAccount>;
    const persistPortfolioAccount =
      jest.fn() as jest.MockedFunction<UpdatePersistPortfolioAccount>;
    const countPortfolioAccountLinkedData =
      jest.fn() as jest.MockedFunction<CountPortfolioAccountLinkedData>;

    await expect(
      updatePortfolioAccount(
        findAccessiblePortfolioAccount,
        countPortfolioAccountLinkedData,
        findNoHistoricalData,
        persistPortfolioAccount,
        {
          profileId: 'profile-id',
          accountId: 'account-id',
          kind: PORTFOLIO_ACCOUNT_KINDS.pea,
          name: '   ',
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: UPDATE_PORTFOLIO_ACCOUNT_ERRORS.missingName,
    });

    expect(findAccessiblePortfolioAccount).not.toHaveBeenCalled();
    expect(persistPortfolioAccount).not.toHaveBeenCalled();
  });

  it('rejects an impossible account opening date on creation', async () => {
    const persistPortfolioAccount =
      jest.fn() as jest.MockedFunction<PersistPortfolioAccount>;

    await expect(
      createPortfolioAccount(persistPortfolioAccount, {
        profileId: 'profile-1',
        kind: 'PEA',
        name: 'PEA',
        openedAt: '2026-02-31',
      }),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_ACCOUNT_ERRORS.invalidOpenedAt,
    });

    expect(persistPortfolioAccount).not.toHaveBeenCalled();
  });

  it('rejects a future account opening date on creation', async () => {
    const persistPortfolioAccount =
      jest.fn() as jest.MockedFunction<PersistPortfolioAccount>;

    await expect(
      createPortfolioAccount(persistPortfolioAccount, {
        profileId: 'profile-1',
        kind: PORTFOLIO_ACCOUNT_KINDS.pea,
        name: 'PEA',
        openedAt: getFutureDateOnlyString(),
      }),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_ACCOUNT_ERRORS.futureOpenedAt,
    });

    expect(persistPortfolioAccount).not.toHaveBeenCalled();
  });

  it('rejects an invalid account kind on update', async () => {
    const findAccessiblePortfolioAccount =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioAccount>;
    const persistPortfolioAccount =
      jest.fn() as jest.MockedFunction<UpdatePersistPortfolioAccount>;
    const countPortfolioAccountLinkedData =
      jest.fn() as jest.MockedFunction<CountPortfolioAccountLinkedData>;

    await expect(
      updatePortfolioAccount(
        findAccessiblePortfolioAccount,
        countPortfolioAccountLinkedData,
        findNoHistoricalData,
        persistPortfolioAccount,
        {
          profileId: 'profile-id',
          accountId: 'account-id',
          kind: 'BANK_TERM_DEPOSIT',
          name: 'PEA principal',
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: UPDATE_PORTFOLIO_ACCOUNT_ERRORS.invalidKind,
    });

    expect(findAccessiblePortfolioAccount).not.toHaveBeenCalled();
    expect(persistPortfolioAccount).not.toHaveBeenCalled();
  });

  it('updates one accessible account', async () => {
    const account: PortfolioAccountSummary = {
      id: 'account-id',
      name: 'PEA long terme',
      kind: PORTFOLIO_ACCOUNT_KINDS.pea,
      institution: 'Boursobank',
      openedAt: new Date('2021-04-12T00:00:00.000Z'),
      currency: 'EUR',
      isArchived: false,
      perContributionDeductibility: null,
      taxExitMode: null,
      createdAt: new Date('2026-01-01T10:00:00.000Z'),
      updatedAt: new Date('2026-01-02T10:00:00.000Z'),
    };
    const findAccessiblePortfolioAccount =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioAccount>;
    const persistPortfolioAccount =
      jest.fn() as jest.MockedFunction<UpdatePersistPortfolioAccount>;

    const countPortfolioAccountLinkedData =
      jest.fn() as jest.MockedFunction<CountPortfolioAccountLinkedData>;

    findAccessiblePortfolioAccount.mockResolvedValue({
      id: 'account-id',
      kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    });
    persistPortfolioAccount.mockResolvedValue(account);

    await expect(
      updatePortfolioAccount(
        findAccessiblePortfolioAccount,
        countPortfolioAccountLinkedData,
        findNoHistoricalData,
        persistPortfolioAccount,
        {
          profileId: 'profile-id',
          accountId: 'account-id',
          kind: PORTFOLIO_ACCOUNT_KINDS.pea,
          name: '  PEA long terme  ',
          institution: '  Boursobank  ',
          openedAt: '2021-04-12',
        },
      ),
    ).resolves.toEqual({
      ok: true,
      account,
    });

    expect(persistPortfolioAccount).toHaveBeenCalledWith({
      accountId: 'account-id',
      profileId: 'profile-id',
      name: 'PEA long terme',
      kind: PORTFOLIO_ACCOUNT_KINDS.pea,
      institution: 'Boursobank',
      openedAt: new Date('2021-04-12T00:00:00.000Z'),
      termDepositContract: null,
    });
  });

  it('rejects changing account kind after linked data exists', async () => {
    const findAccessiblePortfolioAccount =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioAccount>;
    const persistPortfolioAccount =
      jest.fn() as jest.MockedFunction<UpdatePersistPortfolioAccount>;
    const countPortfolioAccountLinkedData =
      jest.fn() as jest.MockedFunction<CountPortfolioAccountLinkedData>;

    findAccessiblePortfolioAccount.mockResolvedValue({
      id: 'account-id',
      kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    });
    countPortfolioAccountLinkedData.mockResolvedValue(1);

    await expect(
      updatePortfolioAccount(
        findAccessiblePortfolioAccount,
        countPortfolioAccountLinkedData,
        findNoHistoricalData,
        persistPortfolioAccount,
        {
          profileId: 'profile-id',
          accountId: 'account-id',
          kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
          name: 'PEA long terme',
          openedAt: '2021-04-12',
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: UPDATE_PORTFOLIO_ACCOUNT_ERRORS.kindLocked,
    });

    expect(persistPortfolioAccount).not.toHaveBeenCalled();
  });

  it('rejects an account opening date after existing operations or valuations', async () => {
    const findAccessiblePortfolioAccount =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioAccount>;
    const persistPortfolioAccount =
      jest.fn() as jest.MockedFunction<UpdatePersistPortfolioAccount>;
    const countPortfolioAccountLinkedData =
      jest.fn() as jest.MockedFunction<CountPortfolioAccountLinkedData>;
    const findEarliestHistoricalDataDate =
      jest.fn() as jest.MockedFunction<FindEarliestPortfolioAccountHistoricalDataDate>;

    findAccessiblePortfolioAccount.mockResolvedValue({
      id: 'account-id',
      kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    });
    findEarliestHistoricalDataDate.mockResolvedValue(
      new Date('2021-06-15T00:00:00.000Z'),
    );

    await expect(
      updatePortfolioAccount(
        findAccessiblePortfolioAccount,
        countPortfolioAccountLinkedData,
        findEarliestHistoricalDataDate,
        persistPortfolioAccount,
        {
          profileId: 'profile-id',
          accountId: 'account-id',
          kind: PORTFOLIO_ACCOUNT_KINDS.pea,
          name: 'PEA long terme',
          openedAt: '2021-07-01',
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: UPDATE_PORTFOLIO_ACCOUNT_ERRORS.openedAtAfterHistoricalData,
    });

    expect(persistPortfolioAccount).not.toHaveBeenCalled();
  });

  it('rejects a future account opening date on update', async () => {
    const findAccessiblePortfolioAccount =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioAccount>;
    const persistPortfolioAccount =
      jest.fn() as jest.MockedFunction<UpdatePersistPortfolioAccount>;
    const countPortfolioAccountLinkedData =
      jest.fn() as jest.MockedFunction<CountPortfolioAccountLinkedData>;

    await expect(
      updatePortfolioAccount(
        findAccessiblePortfolioAccount,
        countPortfolioAccountLinkedData,
        findNoHistoricalData,
        persistPortfolioAccount,
        {
          profileId: 'profile-id',
          accountId: 'account-id',
          kind: PORTFOLIO_ACCOUNT_KINDS.pea,
          name: 'PEA principal',
          openedAt: getFutureDateOnlyString(),
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: UPDATE_PORTFOLIO_ACCOUNT_ERRORS.futureOpenedAt,
    });

    expect(findAccessiblePortfolioAccount).not.toHaveBeenCalled();
    expect(persistPortfolioAccount).not.toHaveBeenCalled();
  });

  it('maps a persistence-level kind lock race to kind locked', async () => {
    const findAccessiblePortfolioAccount =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioAccount>;
    const persistPortfolioAccount =
      jest.fn() as jest.MockedFunction<UpdatePersistPortfolioAccount>;
    const countPortfolioAccountLinkedData =
      jest.fn() as jest.MockedFunction<CountPortfolioAccountLinkedData>;

    findAccessiblePortfolioAccount.mockResolvedValue({
      id: 'account-id',
      kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    });
    countPortfolioAccountLinkedData.mockResolvedValue(0);
    persistPortfolioAccount.mockRejectedValue(
      new PortfolioAccountPersistenceError(
        UPDATE_PORTFOLIO_ACCOUNT_ERRORS.kindLocked,
      ),
    );

    await expect(
      updatePortfolioAccount(
        findAccessiblePortfolioAccount,
        countPortfolioAccountLinkedData,
        findNoHistoricalData,
        persistPortfolioAccount,
        {
          profileId: 'profile-id',
          accountId: 'account-id',
          kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
          name: 'PEA long terme',
          openedAt: '2021-04-12',
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: UPDATE_PORTFOLIO_ACCOUNT_ERRORS.kindLocked,
    });
  });

  it('normalizes an empty institution to null on creation and update', async () => {
    const createdAccount: PortfolioAccountSummary = {
      id: 'created-account-id',
      name: 'Compte crypto',
      kind: PORTFOLIO_ACCOUNT_KINDS.crypto,
      institution: null,
      openedAt: accountOpenedAt,
      currency: 'EUR',
      isArchived: false,
      perContributionDeductibility: null,
      taxExitMode: null,
      createdAt: new Date('2026-01-01T10:00:00.000Z'),
      updatedAt: new Date('2026-01-01T10:00:00.000Z'),
    };
    const updatedAccount: PortfolioAccountSummary = {
      ...createdAccount,
      updatedAt: new Date('2026-01-02T10:00:00.000Z'),
    };
    const createPersistPortfolioAccount =
      jest.fn() as jest.MockedFunction<PersistPortfolioAccount>;
    const findAccessiblePortfolioAccount =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioAccount>;
    const updatePersistPortfolioAccount =
      jest.fn() as jest.MockedFunction<UpdatePersistPortfolioAccount>;
    const countPortfolioAccountLinkedData =
      jest.fn() as jest.MockedFunction<CountPortfolioAccountLinkedData>;

    createPersistPortfolioAccount.mockResolvedValue(createdAccount);
    findAccessiblePortfolioAccount.mockResolvedValue({
      id: 'created-account-id',
      kind: PORTFOLIO_ACCOUNT_KINDS.crypto,
    });
    updatePersistPortfolioAccount.mockResolvedValue(updatedAccount);

    await expect(
      createPortfolioAccount(createPersistPortfolioAccount, {
        profileId: 'profile-id',
        kind: PORTFOLIO_ACCOUNT_KINDS.crypto,
        name: 'Compte crypto',
        institution: '   ',
        openedAt: '2021-04-12',
      }),
    ).resolves.toEqual({
      ok: true,
      account: createdAccount,
    });

    expect(createPersistPortfolioAccount).toHaveBeenCalledWith({
      profileId: 'profile-id',
      name: 'Compte crypto',
      kind: PORTFOLIO_ACCOUNT_KINDS.crypto,
      institution: null,
      openedAt: accountOpenedAt,
      currency: 'EUR',
      termDepositContract: null,
    });

    await expect(
      updatePortfolioAccount(
        findAccessiblePortfolioAccount,
        countPortfolioAccountLinkedData,
        findNoHistoricalData,
        updatePersistPortfolioAccount,
        {
          profileId: 'profile-id',
          accountId: 'created-account-id',
          kind: PORTFOLIO_ACCOUNT_KINDS.crypto,
          name: 'Compte crypto',
          institution: '   ',
          openedAt: '2021-04-12',
        },
      ),
    ).resolves.toEqual({
      ok: true,
      account: updatedAccount,
    });

    expect(updatePersistPortfolioAccount).toHaveBeenCalledWith({
      accountId: 'created-account-id',
      profileId: 'profile-id',
      name: 'Compte crypto',
      kind: PORTFOLIO_ACCOUNT_KINDS.crypto,
      institution: null,
      openedAt: accountOpenedAt,
      termDepositContract: null,
    });
  });

  it('archives one accessible account', async () => {
    const findAccessiblePortfolioAccount =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioAccount>;
    const archivePersistPortfolioAccount =
      jest.fn() as jest.MockedFunction<ArchivePersistPortfolioAccount>;

    findAccessiblePortfolioAccount.mockResolvedValue({
      id: 'account-id',
      kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    });
    archivePersistPortfolioAccount.mockResolvedValue(true);

    await expect(
      archivePortfolioAccount(
        findAccessiblePortfolioAccount,
        archivePersistPortfolioAccount,
        {
          profileId: 'profile-id',
          accountId: 'account-id',
        },
      ),
    ).resolves.toEqual({ ok: true });

    expect(archivePersistPortfolioAccount).toHaveBeenCalledWith({
      accountId: 'account-id',
      profileId: 'profile-id',
    });
  });

  it('rejects archive when the account is not accessible', async () => {
    const findAccessiblePortfolioAccount =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioAccount>;
    const archivePersistPortfolioAccount =
      jest.fn() as jest.MockedFunction<ArchivePersistPortfolioAccount>;

    findAccessiblePortfolioAccount.mockResolvedValue(null);

    await expect(
      archivePortfolioAccount(
        findAccessiblePortfolioAccount,
        archivePersistPortfolioAccount,
        {
          profileId: 'profile-id',
          accountId: 'account-id',
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: ARCHIVE_PORTFOLIO_ACCOUNT_ERRORS.accountNotFound,
    });
  });

  it('restores one accessible archived account', async () => {
    const findAccessiblePortfolioAccount =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioAccount>;
    const restorePersistPortfolioAccount =
      jest.fn() as jest.MockedFunction<RestorePersistPortfolioAccount>;

    findAccessiblePortfolioAccount.mockResolvedValue({
      id: 'account-id',
      kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    });
    restorePersistPortfolioAccount.mockResolvedValue(true);

    await expect(
      restorePortfolioAccount(
        findAccessiblePortfolioAccount,
        restorePersistPortfolioAccount,
        {
          profileId: 'profile-id',
          accountId: 'account-id',
        },
      ),
    ).resolves.toEqual({ ok: true });

    expect(restorePersistPortfolioAccount).toHaveBeenCalledWith({
      accountId: 'account-id',
      profileId: 'profile-id',
    });
  });

  it('rejects restore when the archived account is not accessible', async () => {
    const findAccessiblePortfolioAccount =
      jest.fn() as jest.MockedFunction<FindAccessiblePortfolioAccount>;
    const restorePersistPortfolioAccount =
      jest.fn() as jest.MockedFunction<RestorePersistPortfolioAccount>;

    findAccessiblePortfolioAccount.mockResolvedValue(null);

    await expect(
      restorePortfolioAccount(
        findAccessiblePortfolioAccount,
        restorePersistPortfolioAccount,
        {
          profileId: 'profile-id',
          accountId: 'account-id',
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: RESTORE_PORTFOLIO_ACCOUNT_ERRORS.accountNotFound,
    });
  });

  it('deletes one accessible empty archived account', async () => {
    const findAccessiblePortfolioAccount =
      jest.fn() as jest.MockedFunction<FindDeletablePortfolioAccount>;
    const countPortfolioAccountLinkedData =
      jest.fn() as jest.MockedFunction<CountPortfolioAccountDeletionBlockingData>;
    const deletePersistPortfolioAccount =
      jest.fn() as jest.MockedFunction<DeletePersistPortfolioAccount>;

    findAccessiblePortfolioAccount.mockResolvedValue({
      id: 'account-id',
      kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
      name: 'Compte erreur',
    });
    countPortfolioAccountLinkedData.mockResolvedValue(0);
    deletePersistPortfolioAccount.mockResolvedValue(true);

    await expect(
      deletePortfolioAccount(
        findAccessiblePortfolioAccount,
        countPortfolioAccountLinkedData,
        deletePersistPortfolioAccount,
        {
          profileId: 'profile-id',
          accountId: 'account-id',
          confirmationName: 'Compte erreur',
        },
      ),
    ).resolves.toEqual({ ok: true });

    expect(countPortfolioAccountLinkedData).toHaveBeenCalledWith(
      'account-id',
      PORTFOLIO_ACCOUNT_KINDS.brokerage,
    );
    expect(deletePersistPortfolioAccount).toHaveBeenCalledWith({
      accountId: 'account-id',
      confirmationName: 'Compte erreur',
      profileId: 'profile-id',
    });
  });

  it('does not treat the required single-balance line as blocking account deletion', () => {
    expect(
      countDeletableAccountBlockingPositions(
        PORTFOLIO_ACCOUNT_KINDS.livretA,
        1,
      ),
    ).toBe(0);
    expect(
      countDeletableAccountBlockingPositions(
        PORTFOLIO_ACCOUNT_KINDS.livretA,
        2,
      ),
    ).toBe(1);
    expect(
      countDeletableAccountBlockingPositions(
        PORTFOLIO_ACCOUNT_KINDS.brokerage,
        1,
      ),
    ).toBe(1);
  });

  it('rejects delete when the archived account is not accessible', async () => {
    const findAccessiblePortfolioAccount =
      jest.fn() as jest.MockedFunction<FindDeletablePortfolioAccount>;
    const countPortfolioAccountLinkedData =
      jest.fn() as jest.MockedFunction<CountPortfolioAccountLinkedData>;
    const deletePersistPortfolioAccount =
      jest.fn() as jest.MockedFunction<DeletePersistPortfolioAccount>;

    findAccessiblePortfolioAccount.mockResolvedValue(null);

    await expect(
      deletePortfolioAccount(
        findAccessiblePortfolioAccount,
        countPortfolioAccountLinkedData,
        deletePersistPortfolioAccount,
        {
          profileId: 'profile-id',
          accountId: 'account-id',
          confirmationName: 'Compte erreur',
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: DELETE_PORTFOLIO_ACCOUNT_ERRORS.accountNotFound,
    });

    expect(countPortfolioAccountLinkedData).not.toHaveBeenCalled();
    expect(deletePersistPortfolioAccount).not.toHaveBeenCalled();
  });

  it('rejects delete when the archived account has linked data', async () => {
    const findAccessiblePortfolioAccount =
      jest.fn() as jest.MockedFunction<FindDeletablePortfolioAccount>;
    const countPortfolioAccountLinkedData =
      jest.fn() as jest.MockedFunction<CountPortfolioAccountLinkedData>;
    const deletePersistPortfolioAccount =
      jest.fn() as jest.MockedFunction<DeletePersistPortfolioAccount>;

    findAccessiblePortfolioAccount.mockResolvedValue({
      id: 'account-id',
      kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
      name: 'Compte erreur',
    });
    countPortfolioAccountLinkedData.mockResolvedValue(1);

    await expect(
      deletePortfolioAccount(
        findAccessiblePortfolioAccount,
        countPortfolioAccountLinkedData,
        deletePersistPortfolioAccount,
        {
          profileId: 'profile-id',
          accountId: 'account-id',
          confirmationName: 'Compte erreur',
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: DELETE_PORTFOLIO_ACCOUNT_ERRORS.linkedDataExists,
    });

    expect(deletePersistPortfolioAccount).not.toHaveBeenCalled();
  });

  it('rejects delete when the typed account name does not match', async () => {
    const findAccessiblePortfolioAccount =
      jest.fn() as jest.MockedFunction<FindDeletablePortfolioAccount>;
    const countPortfolioAccountLinkedData =
      jest.fn() as jest.MockedFunction<CountPortfolioAccountLinkedData>;
    const deletePersistPortfolioAccount =
      jest.fn() as jest.MockedFunction<DeletePersistPortfolioAccount>;

    findAccessiblePortfolioAccount.mockResolvedValue({
      id: 'account-id',
      kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
      name: 'Compte erreur',
    });

    await expect(
      deletePortfolioAccount(
        findAccessiblePortfolioAccount,
        countPortfolioAccountLinkedData,
        deletePersistPortfolioAccount,
        {
          profileId: 'profile-id',
          accountId: 'account-id',
          confirmationName: 'Autre compte',
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: DELETE_PORTFOLIO_ACCOUNT_ERRORS.confirmationMismatch,
    });

    expect(countPortfolioAccountLinkedData).not.toHaveBeenCalled();
    expect(deletePersistPortfolioAccount).not.toHaveBeenCalled();
  });

  it('accepts delete confirmation with different letter casing', async () => {
    const findAccessiblePortfolioAccount =
      jest.fn() as jest.MockedFunction<FindDeletablePortfolioAccount>;
    const countPortfolioAccountLinkedData =
      jest.fn() as jest.MockedFunction<CountPortfolioAccountLinkedData>;
    const deletePersistPortfolioAccount =
      jest.fn() as jest.MockedFunction<DeletePersistPortfolioAccount>;

    findAccessiblePortfolioAccount.mockResolvedValue({
      id: 'account-id',
      kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
      name: 'Compte Erreur',
    });
    countPortfolioAccountLinkedData.mockResolvedValue(0);
    deletePersistPortfolioAccount.mockResolvedValue(true);

    await expect(
      deletePortfolioAccount(
        findAccessiblePortfolioAccount,
        countPortfolioAccountLinkedData,
        deletePersistPortfolioAccount,
        {
          profileId: 'profile-id',
          accountId: 'account-id',
          confirmationName: 'compte erreur',
        },
      ),
    ).resolves.toEqual({ ok: true });

    expect(deletePersistPortfolioAccount).toHaveBeenCalledWith({
      accountId: 'account-id',
      confirmationName: 'compte erreur',
      profileId: 'profile-id',
    });
  });
});

function getFutureDateOnlyString() {
  const futureDate = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);

  return getTodayDateOnlyString({ now: futureDate });
}
