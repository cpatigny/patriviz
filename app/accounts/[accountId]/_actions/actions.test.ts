/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_POSITION_ASSET_TYPES,
} from '@/lib/constants/portfolio';
import type {
  PortfolioAccountDetail,
  PortfolioAccountKind,
  PortfolioPositionSummary,
} from '@/lib/types/portfolio';
import {
  CREATE_PORTFOLIO_POSITION_ERRORS,
  PortfolioPositionPersistenceError,
  UPDATE_PORTFOLIO_POSITION_ERRORS,
} from '@/lib/portfolio/portfolio-positions';

import type {
  DeletePortfolioPositionState,
  PortfolioPositionFormState,
} from './actions';

type RequireCurrentProfileMock = () => Promise<{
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
) => Promise<{
  accountKind: PortfolioAccountKind;
  assetType: string;
  id: string;
  portfolioAccountId: string;
} | null>;

type CountPrismaPortfolioTransactionsForPositionMock = (
  positionId: string,
) => Promise<number>;
type CountPrismaPortfolioValuationSnapshotsForPositionMock = (
  positionId: string,
) => Promise<number>;

type CreatePrismaPortfolioPositionMock = (input: {
  assetType: string;
  isin: string | null;
  label: string;
  portfolioAccountId: string;
  symbol: string | null;
}) => Promise<PortfolioPositionSummary>;

type UpdatePrismaPortfolioPositionMock = (input: {
  assetType: string;
  isin: string | null;
  label: string;
  portfolioAccountId: string;
  profileId: string;
  positionId: string;
  symbol: string | null;
}) => Promise<PortfolioPositionSummary | null>;

type PositionMutationScope = {
  accountId: string;
  positionId: string;
  profileId: string;
};
type DeletePrismaPortfolioPositionMock = (
  input: PositionMutationScope,
) => Promise<boolean>;
type ArchivePrismaPortfolioPositionMock = (
  input: PositionMutationScope,
) => Promise<PortfolioPositionSummary | null>;
type RefreshMock = () => void;

const requireCurrentProfileMock =
  jest.fn() as jest.MockedFunction<RequireCurrentProfileMock>;
const findPrismaPortfolioAccountByIdForProfileMock =
  jest.fn() as jest.MockedFunction<FindPrismaPortfolioAccountByIdForProfileMock>;
const findPrismaPortfolioPositionByIdForProfileAndAccountMock =
  jest.fn() as jest.MockedFunction<FindPrismaPortfolioPositionByIdForProfileAndAccountMock>;
const countPrismaPortfolioTransactionsForPositionMock =
  jest.fn() as jest.MockedFunction<CountPrismaPortfolioTransactionsForPositionMock>;
const countPrismaPortfolioValuationSnapshotsForPositionMock =
  jest.fn() as jest.MockedFunction<CountPrismaPortfolioValuationSnapshotsForPositionMock>;
const createPrismaPortfolioPositionMock =
  jest.fn() as jest.MockedFunction<CreatePrismaPortfolioPositionMock>;
const updatePrismaPortfolioPositionMock =
  jest.fn() as jest.MockedFunction<UpdatePrismaPortfolioPositionMock>;
const deletePrismaPortfolioPositionMock =
  jest.fn() as jest.MockedFunction<DeletePrismaPortfolioPositionMock>;
const archivePrismaPortfolioPositionMock =
  jest.fn() as jest.MockedFunction<ArchivePrismaPortfolioPositionMock>;
const restorePrismaPortfolioPositionMock =
  jest.fn() as jest.MockedFunction<ArchivePrismaPortfolioPositionMock>;
const findPrismaArchivedPortfolioPositionByIdForProfileAndAccountMock =
  jest.fn() as jest.MockedFunction<FindPrismaPortfolioPositionByIdForProfileAndAccountMock>;
const refreshMock = jest.fn() as jest.MockedFunction<RefreshMock>;
const invalidatePortfolioCachesForAccountMock =
  jest.fn<() => Promise<number>>();
const recomputePortfolioAnalyticsForTouchedAccountsMock =
  jest.fn<() => Promise<unknown>>();
const assertCanCreatePortfolioPositionsMock =
  jest.fn<
    (
      profileId: string,
      requestedCount: number,
    ) => Promise<{ ok: true } | { message: string; ok: false }>
  >();

jest.mock('@/lib/auth/profile-runtime', () => ({
  requireCurrentProfile: requireCurrentProfileMock,
}));

jest.mock('@/lib/billing/billing-usage', () => ({
  assertCanCreatePortfolioPositions: assertCanCreatePortfolioPositionsMock,
  withBillingQuotaLock: async (
    _profileId: string,
    operation: () => Promise<unknown>,
  ) => operation(),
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

jest.mock('@/lib/portfolio/portfolio-account-repository', () => ({
  findPrismaPortfolioAccountByIdForProfile:
    findPrismaPortfolioAccountByIdForProfileMock,
}));

jest.mock('@/lib/portfolio/portfolio-position-repository', () => ({
  archivePrismaPortfolioPosition: archivePrismaPortfolioPositionMock,
  countPrismaPortfolioTransactionsForPosition:
    countPrismaPortfolioTransactionsForPositionMock,
  countPrismaPortfolioValuationSnapshotsForPosition:
    countPrismaPortfolioValuationSnapshotsForPositionMock,
  createPrismaPortfolioPosition: createPrismaPortfolioPositionMock,
  deletePrismaPortfolioPosition: deletePrismaPortfolioPositionMock,
  findPrismaPortfolioPositionByIdForProfileAndAccount:
    findPrismaPortfolioPositionByIdForProfileAndAccountMock,
  findPrismaArchivedPortfolioPositionByIdForProfileAndAccount:
    findPrismaArchivedPortfolioPositionByIdForProfileAndAccountMock,
  restorePrismaPortfolioPosition: restorePrismaPortfolioPositionMock,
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
    status: 'idle',
  };
  const initialDeleteState: DeletePortfolioPositionState = {
    message: null,
    status: 'idle',
  };

  beforeEach(() => {
    requireCurrentProfileMock.mockReset();
    findPrismaPortfolioAccountByIdForProfileMock.mockReset();
    findPrismaPortfolioPositionByIdForProfileAndAccountMock.mockReset();
    findPrismaArchivedPortfolioPositionByIdForProfileAndAccountMock.mockReset();
    countPrismaPortfolioTransactionsForPositionMock.mockReset();
    countPrismaPortfolioValuationSnapshotsForPositionMock.mockReset();
    createPrismaPortfolioPositionMock.mockReset();
    updatePrismaPortfolioPositionMock.mockReset();
    deletePrismaPortfolioPositionMock.mockReset();
    archivePrismaPortfolioPositionMock.mockReset();
    restorePrismaPortfolioPositionMock.mockReset();
    deletePrismaPortfolioPositionMock.mockResolvedValue(true);
    assertCanCreatePortfolioPositionsMock.mockReset();
    assertCanCreatePortfolioPositionsMock.mockResolvedValue({ ok: true });
    refreshMock.mockReset();
    recomputePortfolioAnalyticsForTouchedAccountsMock.mockReset();
    recomputePortfolioAnalyticsForTouchedAccountsMock.mockResolvedValue({
      ok: true,
    });
    invalidatePortfolioCachesForAccountMock.mockResolvedValue(0);
  });

  it('returns a schema validation error when the label is missing on create', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
      userId: 'user-1',
    });

    const { createPortfolioPositionAction } = await import('./actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('label', '   ');
    formData.set('assetType', PORTFOLIO_POSITION_ASSET_TYPES.stock);

    await expect(
      createPortfolioPositionAction(initialFormState, formData),
    ).resolves.toEqual({
      focusField: 'label',
      labelError: 'Le nom du support est requis',
      message: 'Le nom du support est requis',
      status: 'error',
    });
  });

  it('returns a schema validation error when the ISIN is invalid on create', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
      userId: 'user-1',
    });

    const { createPortfolioPositionAction } = await import('./actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('label', 'Amundi World');
    formData.set('assetType', PORTFOLIO_POSITION_ASSET_TYPES.etf);
    formData.set('isin', 'INVALID');

    await expect(
      createPortfolioPositionAction(initialFormState, formData),
    ).resolves.toEqual({
      focusField: 'isin',
      labelError: null,
      message: 'L’ISIN doit contenir 12 caractères au format valide',
      status: 'error',
    });
  });

  it('returns an ISIN-focused error when a create hits an existing account ISIN', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
      userId: 'user-1',
    });
    findPrismaPortfolioAccountByIdForProfileMock.mockResolvedValue({
      id: 'account-1',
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
    });
    createPrismaPortfolioPositionMock.mockRejectedValue(
      new PortfolioPositionPersistenceError(
        CREATE_PORTFOLIO_POSITION_ERRORS.duplicateIsin,
      ),
    );

    const { createPortfolioPositionAction } = await import('./actions');
    const formData = createPositionFormData();
    formData.set('isin', 'LU1681043599');

    await expect(
      createPortfolioPositionAction(initialFormState, formData),
    ).resolves.toEqual({
      focusField: 'isin',
      labelError: null,
      message: 'Cet ISIN est déjà utilisé par un autre support de ce compte',
      status: 'error',
    });
  });

  it('returns a schema validation error when the account id is invalid on create', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
      userId: 'user-1',
    });

    const { createPortfolioPositionAction } = await import('./actions');
    const formData = new FormData();
    formData.set('accountId', '   ');
    formData.set('label', 'Amundi World');
    formData.set('assetType', PORTFOLIO_POSITION_ASSET_TYPES.etf);

    await expect(
      createPortfolioPositionAction(initialFormState, formData),
    ).resolves.toEqual({
      focusField: null,
      labelError: null,
      message: 'Le support ciblé est invalide',
      status: 'error',
    });
  });

  it('returns a schema validation error when the asset type is invalid on create', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
      userId: 'user-1',
    });

    const { createPortfolioPositionAction } = await import('./actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('label', 'Amundi World');
    formData.set('assetType', 'NOT_AN_ASSET_TYPE');

    await expect(
      createPortfolioPositionAction(initialFormState, formData),
    ).resolves.toEqual({
      focusField: null,
      labelError: null,
      message: 'Le type de support est invalide',
      status: 'error',
    });
  });

  it('returns specific required metadata fields when creating a typed position is incomplete', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
      userId: 'user-1',
    });

    const { createPortfolioPositionAction } = await import('./actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('label', 'OAT 2034');
    formData.set('assetType', PORTFOLIO_POSITION_ASSET_TYPES.bond);
    formData.set('bondIssuer', 'État français');

    await expect(
      createPortfolioPositionAction(initialFormState, formData),
    ).resolves.toEqual({
      focusField: null,
      labelError: null,
      message:
        'Renseignez les champs requis pour ce type de support : nominal, coupon annuel, échéance.',
      status: 'error',
    });
  });

  it('returns a schema validation error when the symbol is too long on create', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
      userId: 'user-1',
    });

    const { createPortfolioPositionAction } = await import('./actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('label', 'Amundi World');
    formData.set('assetType', PORTFOLIO_POSITION_ASSET_TYPES.etf);
    formData.set('symbol', 'a'.repeat(33));

    await expect(
      createPortfolioPositionAction(initialFormState, formData),
    ).resolves.toEqual({
      focusField: null,
      labelError: null,
      message: 'Le symbole dépasse 32 caractères',
      status: 'error',
    });
  });

  it('returns an error when the target account is not accessible on create', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
      userId: 'user-1',
    });
    findPrismaPortfolioAccountByIdForProfileMock.mockResolvedValue(null);

    const { createPortfolioPositionAction } = await import('./actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('label', 'Amundi World');
    formData.set('assetType', PORTFOLIO_POSITION_ASSET_TYPES.etf);

    await expect(
      createPortfolioPositionAction(initialFormState, formData),
    ).resolves.toEqual({
      focusField: null,
      labelError: null,
      message: "Ce compte d'investissement est introuvable",
      status: 'error',
    });
  });

  it('blocks creating a position for an archived account', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
      userId: 'user-1',
    });
    findPrismaPortfolioAccountByIdForProfileMock.mockResolvedValue(null);

    const { createPortfolioPositionAction } = await import('./actions');
    const formData = createPositionFormData();

    await expect(
      createPortfolioPositionAction(initialFormState, formData),
    ).resolves.toEqual({
      focusField: null,
      labelError: null,
      message: "Ce compte d'investissement est introuvable",
      status: 'error',
    });

    expect(createPrismaPortfolioPositionMock).not.toHaveBeenCalled();
  });

  it('blocks creating a position when the billing quota is reached', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
      userId: 'user-1',
    });
    assertCanCreatePortfolioPositionsMock.mockResolvedValue({
      message: 'Limite de supports atteinte.',
      ok: false,
    });

    const { createPortfolioPositionAction } = await import('./actions');
    const formData = createPositionFormData();

    await expect(
      createPortfolioPositionAction(initialFormState, formData),
    ).resolves.toEqual({
      focusField: null,
      labelError: null,
      message: 'Limite de supports atteinte.',
      status: 'error',
    });

    expect(assertCanCreatePortfolioPositionsMock).toHaveBeenCalledWith(
      'profile-1',
      1,
    );
    expect(createPrismaPortfolioPositionMock).not.toHaveBeenCalled();
  });

  it('rejects creating a position type that does not match the account type', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
      userId: 'user-1',
    });
    findPrismaPortfolioAccountByIdForProfileMock.mockResolvedValue({
      id: 'account-1',
      name: 'Compte crypto',
      kind: PORTFOLIO_ACCOUNT_KINDS.crypto,
      institution: 'Binance',
      openedAt: new Date('2021-04-12T00:00:00.000Z'),
      currency: 'EUR',
      isArchived: false,
      perContributionDeductibility: null,
      taxExitMode: null,
      createdAt: new Date('2026-01-01T10:00:00.000Z'),
      updatedAt: new Date('2026-01-01T10:00:00.000Z'),
    });

    const { createPortfolioPositionAction } = await import('./actions');
    const formData = createPositionFormData();

    await expect(
      createPortfolioPositionAction(initialFormState, formData),
    ).resolves.toEqual({
      focusField: null,
      labelError: null,
      message: 'Ce type de support n’est pas disponible pour ce type de compte',
      status: 'error',
    });

    expect(createPrismaPortfolioPositionMock).not.toHaveBeenCalled();
  });

  it('rejects manual position creation for a single-balance account', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
      userId: 'user-1',
    });
    findPrismaPortfolioAccountByIdForProfileMock.mockResolvedValue({
      id: 'account-1',
      name: 'Livret A',
      kind: PORTFOLIO_ACCOUNT_KINDS.livretA,
      institution: 'Banque',
      openedAt: new Date('2021-04-12T00:00:00.000Z'),
      currency: 'EUR',
      isArchived: false,
      perContributionDeductibility: null,
      taxExitMode: null,
      createdAt: new Date('2026-01-01T10:00:00.000Z'),
      updatedAt: new Date('2026-01-01T10:00:00.000Z'),
    });

    const { createPortfolioPositionAction } = await import('./actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('label', 'Solde Livret A');
    formData.set('assetType', PORTFOLIO_POSITION_ASSET_TYPES.cash);

    await expect(
      createPortfolioPositionAction(initialFormState, formData),
    ).resolves.toEqual({
      focusField: null,
      labelError: null,
      message:
        'Ce type de compte suit un solde unique. Ajoutez des mouvements ou des valorisations sur le solde existant.',
      status: 'error',
    });

    expect(createPrismaPortfolioPositionMock).not.toHaveBeenCalled();
  });

  it('returns a success state after updating a valid position shell', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
      userId: 'user-1',
    });
    findPrismaPortfolioPositionByIdForProfileAndAccountMock.mockResolvedValue({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
      id: 'position-1',
      portfolioAccountId: 'account-1',
    });
    updatePrismaPortfolioPositionMock.mockResolvedValue({
      id: 'position-1',
      label: 'Amundi World',
      symbol: 'CW8',
      isin: 'LU1681043599',
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
      createdAt: new Date('2026-01-01T10:00:00.000Z'),
      updatedAt: new Date('2026-01-02T10:00:00.000Z'),
    });

    const { updatePortfolioPositionAction } = await import('./actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('positionId', 'position-1');
    formData.set('label', 'Amundi World');
    formData.set('assetType', PORTFOLIO_POSITION_ASSET_TYPES.etf);
    formData.set('symbol', 'CW8');
    formData.set('isin', 'lu1681043599');

    await expect(
      updatePortfolioPositionAction(initialFormState, formData),
    ).resolves.toEqual({
      focusField: null,
      labelError: null,
      message: 'Support mis à jour : Amundi World.',
      position: {
        id: 'position-1',
        label: 'Amundi World',
        symbol: 'CW8',
        isin: 'LU1681043599',
        assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
        createdAt: new Date('2026-01-01T10:00:00.000Z'),
        updatedAt: new Date('2026-01-02T10:00:00.000Z'),
      },
      status: 'success',
    });

    expect(updatePrismaPortfolioPositionMock).toHaveBeenCalledWith(
      expect.objectContaining({
        positionId: 'position-1',
        portfolioAccountId: 'account-1',
        profileId: 'profile-1',
        label: 'Amundi World',
        assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
        symbol: 'CW8',
        isin: 'LU1681043599',
      }),
    );
    expect(refreshMock).not.toHaveBeenCalled();
  });

  it('returns a clear error when changing a position type with history', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
      userId: 'user-1',
    });
    findPrismaPortfolioPositionByIdForProfileAndAccountMock.mockResolvedValue({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
      id: 'position-1',
      portfolioAccountId: 'account-1',
    });
    countPrismaPortfolioTransactionsForPositionMock.mockResolvedValue(1);
    countPrismaPortfolioValuationSnapshotsForPositionMock.mockResolvedValue(0);

    const { updatePortfolioPositionAction } = await import('./actions');
    const formData = createPositionFormData();
    formData.set('positionId', 'position-1');
    formData.set('assetType', PORTFOLIO_POSITION_ASSET_TYPES.etf);

    await expect(
      updatePortfolioPositionAction(initialFormState, formData),
    ).resolves.toEqual({
      focusField: null,
      labelError: null,
      message:
        'Le type ne peut plus être modifié après ajout d’un historique. Créez un nouveau support si le support doit changer de nature.',
      status: 'error',
    });

    expect(updatePrismaPortfolioPositionMock).not.toHaveBeenCalled();
  });

  it('returns an ISIN-focused error when an update hits an existing account ISIN', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
      userId: 'user-1',
    });
    findPrismaPortfolioPositionByIdForProfileAndAccountMock.mockResolvedValue({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.pea,
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
      id: 'position-1',
      portfolioAccountId: 'account-1',
    });
    countPrismaPortfolioTransactionsForPositionMock.mockResolvedValue(0);
    countPrismaPortfolioValuationSnapshotsForPositionMock.mockResolvedValue(0);
    updatePrismaPortfolioPositionMock.mockRejectedValue(
      new PortfolioPositionPersistenceError(
        UPDATE_PORTFOLIO_POSITION_ERRORS.duplicateIsin,
      ),
    );

    const { updatePortfolioPositionAction } = await import('./actions');
    const formData = createPositionFormData();
    formData.set('positionId', 'position-1');
    formData.set('isin', 'LU1681043599');

    await expect(
      updatePortfolioPositionAction(initialFormState, formData),
    ).resolves.toEqual({
      focusField: 'isin',
      labelError: null,
      message: 'Cet ISIN est déjà utilisé par un autre support de ce compte',
      status: 'error',
    });
  });

  it('returns an error when the edited position is not accessible', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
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

    await expect(
      updatePortfolioPositionAction(initialFormState, formData),
    ).resolves.toEqual({
      focusField: null,
      labelError: null,
      message: 'Ce support est introuvable',
      status: 'error',
    });
  });

  it('blocks editing a position for an archived account', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
      userId: 'user-1',
    });
    findPrismaPortfolioPositionByIdForProfileAndAccountMock.mockResolvedValue(
      null,
    );

    const { updatePortfolioPositionAction } = await import('./actions');
    const formData = createPositionFormData();
    formData.set('positionId', 'position-1');

    await expect(
      updatePortfolioPositionAction(initialFormState, formData),
    ).resolves.toEqual({
      focusField: null,
      labelError: null,
      message: 'Ce support est introuvable',
      status: 'error',
    });

    expect(updatePrismaPortfolioPositionMock).not.toHaveBeenCalled();
  });

  it('returns a schema validation error when the asset type is invalid on update', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
      userId: 'user-1',
    });

    const { updatePortfolioPositionAction } = await import('./actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('positionId', 'position-1');
    formData.set('label', 'Amundi World');
    formData.set('assetType', 'NOT_AN_ASSET_TYPE');

    await expect(
      updatePortfolioPositionAction(initialFormState, formData),
    ).resolves.toEqual({
      focusField: null,
      labelError: null,
      message: 'Le type de support est invalide',
      status: 'error',
    });
  });

  it('returns specific required metadata fields when updating a typed position is incomplete', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
      userId: 'user-1',
    });
    findPrismaPortfolioPositionByIdForProfileAndAccountMock.mockResolvedValue({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.scpi,
      id: 'position-1',
      portfolioAccountId: 'account-1',
    });

    const { updatePortfolioPositionAction } = await import('./actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('positionId', 'position-1');
    formData.set('label', 'SCPI Corum Origin');
    formData.set('assetType', PORTFOLIO_POSITION_ASSET_TYPES.scpi);
    formData.set('scpiSharePrice', '204.00');

    await expect(
      updatePortfolioPositionAction(initialFormState, formData),
    ).resolves.toEqual({
      focusField: null,
      labelError: null,
      message:
        'Renseignez les champs requis pour ce type de support : prix de retrait.',
      status: 'error',
    });
  });

  it('returns a schema validation error when the symbol is too long on update', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
      userId: 'user-1',
    });

    const { updatePortfolioPositionAction } = await import('./actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('positionId', 'position-1');
    formData.set('label', 'Amundi World');
    formData.set('assetType', PORTFOLIO_POSITION_ASSET_TYPES.etf);
    formData.set('symbol', 'a'.repeat(33));

    await expect(
      updatePortfolioPositionAction(initialFormState, formData),
    ).resolves.toEqual({
      focusField: null,
      labelError: null,
      message: 'Le symbole dépasse 32 caractères',
      status: 'error',
    });
  });

  it('returns a schema validation error when the position id is invalid on update', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
      userId: 'user-1',
    });

    const { updatePortfolioPositionAction } = await import('./actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('positionId', '   ');
    formData.set('label', 'Amundi World');
    formData.set('assetType', PORTFOLIO_POSITION_ASSET_TYPES.etf);

    await expect(
      updatePortfolioPositionAction(initialFormState, formData),
    ).resolves.toEqual({
      focusField: null,
      labelError: null,
      message: 'Le support ciblé est invalide',
      status: 'error',
    });
  });

  it('returns an error when the delete payload is invalid', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
      userId: 'user-1',
    });

    const { deletePortfolioPositionAction } = await import('./actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('positionId', '   ');

    await expect(
      deletePortfolioPositionAction(initialDeleteState, formData),
    ).resolves.toEqual({
      message: 'Le support ciblé est invalide',
      status: 'error',
    });
  });

  it('returns an error when deleting a position still linked to transactions', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
      userId: 'user-1',
    });
    findPrismaPortfolioPositionByIdForProfileAndAccountMock.mockResolvedValue({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
      id: 'position-1',
      portfolioAccountId: 'account-1',
    });
    countPrismaPortfolioTransactionsForPositionMock.mockResolvedValue(2);
    countPrismaPortfolioValuationSnapshotsForPositionMock.mockResolvedValue(0);

    const { deletePortfolioPositionAction } = await import('./actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('positionId', 'position-1');

    await expect(
      deletePortfolioPositionAction(initialDeleteState, formData),
    ).resolves.toEqual({
      message: 'Supprimez d’abord l’historique lié à ce support',
      status: 'error',
    });
  });

  it('returns an error when deleting a position still linked to valuations', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
      userId: 'user-1',
    });
    findPrismaPortfolioPositionByIdForProfileAndAccountMock.mockResolvedValue({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
      id: 'position-1',
      portfolioAccountId: 'account-1',
    });
    countPrismaPortfolioTransactionsForPositionMock.mockResolvedValue(0);
    countPrismaPortfolioValuationSnapshotsForPositionMock.mockResolvedValue(2);

    const { deletePortfolioPositionAction } = await import('./actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('positionId', 'position-1');

    await expect(
      deletePortfolioPositionAction(initialDeleteState, formData),
    ).resolves.toEqual({
      message: 'Supprimez d’abord l’historique lié à ce support',
      status: 'error',
    });

    expect(deletePrismaPortfolioPositionMock).not.toHaveBeenCalled();
  });

  it('returns an error when deleting a single-balance account position', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
      userId: 'user-1',
    });
    findPrismaPortfolioPositionByIdForProfileAndAccountMock.mockResolvedValue({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.livretA,
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.cash,
      id: 'position-balance',
      portfolioAccountId: 'account-1',
    });

    const { deletePortfolioPositionAction } = await import('./actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('positionId', 'position-balance');

    await expect(
      deletePortfolioPositionAction(initialDeleteState, formData),
    ).resolves.toEqual({
      message:
        'Le solde de ce compte ne peut pas être supprimé séparément. Supprimez le compte archivé si vous ne voulez plus le suivre.',
      status: 'error',
    });

    expect(deletePrismaPortfolioPositionMock).not.toHaveBeenCalled();
  });

  it('returns a success state after deleting an accessible position shell', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
      userId: 'user-1',
    });
    findPrismaPortfolioPositionByIdForProfileAndAccountMock.mockResolvedValue({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
      id: 'position-1',
      portfolioAccountId: 'account-1',
    });
    countPrismaPortfolioTransactionsForPositionMock.mockResolvedValue(0);
    countPrismaPortfolioValuationSnapshotsForPositionMock.mockResolvedValue(0);

    const { deletePortfolioPositionAction } = await import('./actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('positionId', 'position-1');

    await expect(
      deletePortfolioPositionAction(initialDeleteState, formData),
    ).resolves.toEqual({
      deletedPositionId: 'position-1',
      message: 'Support supprimé',
      status: 'success',
    });

    expect(deletePrismaPortfolioPositionMock).toHaveBeenCalledWith({
      accountId: 'account-1',
      positionId: 'position-1',
      profileId: 'profile-1',
    });
    expect(refreshMock).not.toHaveBeenCalled();
  });

  it('returns an error when deleting an inaccessible position', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
      userId: 'user-1',
    });
    findPrismaPortfolioPositionByIdForProfileAndAccountMock.mockResolvedValue(
      null,
    );

    const { deletePortfolioPositionAction } = await import('./actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('positionId', 'position-1');

    await expect(
      deletePortfolioPositionAction(initialDeleteState, formData),
    ).resolves.toEqual({
      message: 'Ce support est introuvable',
      status: 'error',
    });
  });

  it('blocks deleting a position for an archived account', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
      userId: 'user-1',
    });
    findPrismaPortfolioPositionByIdForProfileAndAccountMock.mockResolvedValue(
      null,
    );

    const { deletePortfolioPositionAction } = await import('./actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('positionId', 'position-1');

    await expect(
      deletePortfolioPositionAction(initialDeleteState, formData),
    ).resolves.toEqual({
      message: 'Ce support est introuvable',
      status: 'error',
    });

    expect(
      countPrismaPortfolioTransactionsForPositionMock,
    ).not.toHaveBeenCalled();
    expect(
      countPrismaPortfolioValuationSnapshotsForPositionMock,
    ).not.toHaveBeenCalled();
    expect(deletePrismaPortfolioPositionMock).not.toHaveBeenCalled();
  });

  it('returns a success state after archiving an accessible position', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
      userId: 'user-1',
    });
    findPrismaPortfolioPositionByIdForProfileAndAccountMock.mockResolvedValue({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
      id: 'position-1',
      portfolioAccountId: 'account-1',
    });
    archivePrismaPortfolioPositionMock.mockResolvedValue({
      id: 'position-1',
      label: 'Amundi World',
      symbol: 'CW8',
      isin: 'LU1681043599',
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
      isArchived: true,
      createdAt: new Date('2026-01-01T10:00:00.000Z'),
      updatedAt: new Date('2026-01-02T10:00:00.000Z'),
    });

    const { archivePortfolioPositionAction } = await import('./actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('positionId', 'position-1');

    await expect(
      archivePortfolioPositionAction(initialDeleteState, formData),
    ).resolves.toMatchObject({
      message: 'Support archivé : Amundi World.',
      position: {
        id: 'position-1',
        isArchived: true,
      },
      status: 'success',
    });

    expect(archivePrismaPortfolioPositionMock).toHaveBeenCalledWith({
      accountId: 'account-1',
      positionId: 'position-1',
      profileId: 'profile-1',
    });
  });

  it('returns an error when archiving a single-balance account position', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
      userId: 'user-1',
    });
    findPrismaPortfolioPositionByIdForProfileAndAccountMock.mockResolvedValue({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.livretA,
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.cash,
      id: 'position-balance',
      portfolioAccountId: 'account-1',
    });

    const { archivePortfolioPositionAction } = await import('./actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('positionId', 'position-balance');

    await expect(
      archivePortfolioPositionAction(initialDeleteState, formData),
    ).resolves.toEqual({
      message:
        'Le solde de ce compte ne peut pas être archivé séparément. Archivez le compte si vous ne voulez plus le suivre.',
      status: 'error',
    });

    expect(archivePrismaPortfolioPositionMock).not.toHaveBeenCalled();
  });

  it('returns a success state after restoring an archived position', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
      userId: 'user-1',
    });
    findPrismaArchivedPortfolioPositionByIdForProfileAndAccountMock.mockResolvedValue(
      {
        accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
        assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
        id: 'position-1',
        portfolioAccountId: 'account-1',
      },
    );
    restorePrismaPortfolioPositionMock.mockResolvedValue({
      id: 'position-1',
      label: 'Amundi World',
      symbol: 'CW8',
      isin: 'LU1681043599',
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
      isArchived: false,
      createdAt: new Date('2026-01-01T10:00:00.000Z'),
      updatedAt: new Date('2026-01-02T10:00:00.000Z'),
    });

    const { restorePortfolioPositionAction } = await import('./actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('positionId', 'position-1');

    await expect(
      restorePortfolioPositionAction(initialDeleteState, formData),
    ).resolves.toMatchObject({
      message: 'Support restauré : Amundi World.',
      position: {
        id: 'position-1',
        isArchived: false,
      },
      status: 'success',
    });

    expect(restorePrismaPortfolioPositionMock).toHaveBeenCalledWith({
      accountId: 'account-1',
      positionId: 'position-1',
      profileId: 'profile-1',
    });
  });
});

function createPositionFormData() {
  const formData = new FormData();
  formData.set('accountId', 'account-1');
  formData.set('label', 'Amundi World');
  formData.set('assetType', PORTFOLIO_POSITION_ASSET_TYPES.etf);

  return formData;
}
