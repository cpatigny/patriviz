/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import type { PortfolioTaxLotSummary } from '@/lib/types/portfolio';

import type {
  DeletePortfolioTaxHistoryState,
  PortfolioTaxHistoryFormState,
} from './tax-history-actions';

type RequireCurrentProfileMock = () => Promise<{
  email: string;
  profile: { displayName: string | null; id: string };
  userId: string;
}>;

type CreatePrismaPortfolioTaxLotMock = (input: {
  acquiredAt: Date;
  amount?: string | null;
  costBasisAmount?: string | null;
  feeAmount?: string | null;
  kind: string;
  metadata?: {
    cryptoDisposal?: {
      globalAcquisitionCostAmount?: string;
      globalPortfolioValueBeforeDisposalAmount?: string;
    };
    recordedAt: string;
    source: string;
  };
  portfolioAccountId: string;
  profileId: string;
}) => Promise<PortfolioTaxLotSummary | null>;

type DeletePrismaPortfolioTaxLotMock = (input: {
  accountId: string;
  profileId: string;
  taxLotId: string;
}) => Promise<boolean>;
type UpdatePrismaPortfolioTaxLotMock = (input: {
  acquiredAt: Date;
  amount?: string | null;
  costBasisAmount?: string | null;
  feeAmount?: string | null;
  kind: string;
  metadata?: {
    cryptoDisposal?: {
      globalAcquisitionCostAmount?: string;
      globalPortfolioValueBeforeDisposalAmount?: string;
    };
    recordedAt: string;
    source: string;
  };
  portfolioAccountId: string;
  profileId: string;
  taxLotId: string;
}) => Promise<PortfolioTaxLotSummary | null>;

const requireCurrentProfileMock =
  jest.fn() as jest.MockedFunction<RequireCurrentProfileMock>;
const createPrismaPortfolioTaxLotMock =
  jest.fn() as jest.MockedFunction<CreatePrismaPortfolioTaxLotMock>;
const deletePrismaPortfolioTaxLotMock =
  jest.fn() as jest.MockedFunction<DeletePrismaPortfolioTaxLotMock>;
const updatePrismaPortfolioTaxLotMock =
  jest.fn() as jest.MockedFunction<UpdatePrismaPortfolioTaxLotMock>;
const revalidatePathMock = jest.fn();
const invalidatePortfolioCachesForAccountMock =
  jest.fn<() => Promise<number>>();
const recomputePortfolioAnalyticsForTouchedAccountsMock =
  jest.fn<() => Promise<unknown>>();
const assertCanCreateTaxHistoryEntriesMock =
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
  assertCanCreateTaxHistoryEntries: assertCanCreateTaxHistoryEntriesMock,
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

jest.mock('next/cache', () => ({
  revalidatePath: revalidatePathMock,
}));

jest.mock('@/lib/portfolio/tax/lots/portfolio-tax-lot-repository', () => ({
  createPrismaPortfolioTaxLot: createPrismaPortfolioTaxLotMock,
  deletePrismaPortfolioTaxLot: deletePrismaPortfolioTaxLotMock,
  updatePrismaPortfolioTaxLot: updatePrismaPortfolioTaxLotMock,
}));

describe('portfolio tax history actions', () => {
  const initialCreateState: PortfolioTaxHistoryFormState = {
    amountError: null,
    dateError: null,
    message: null,
    quantityError: null,
    status: 'idle',
  };
  const initialDeleteState: DeletePortfolioTaxHistoryState = {
    message: null,
    status: 'idle',
  };

  beforeEach(() => {
    requireCurrentProfileMock.mockReset();
    createPrismaPortfolioTaxLotMock.mockReset();
    deletePrismaPortfolioTaxLotMock.mockReset();
    updatePrismaPortfolioTaxLotMock.mockReset();
    revalidatePathMock.mockReset();
    invalidatePortfolioCachesForAccountMock.mockResolvedValue(0);
    recomputePortfolioAnalyticsForTouchedAccountsMock.mockReset();
    recomputePortfolioAnalyticsForTouchedAccountsMock.mockResolvedValue({
      ok: true,
    });
    assertCanCreateTaxHistoryEntriesMock.mockReset();
    assertCanCreateTaxHistoryEntriesMock.mockResolvedValue({ ok: true });
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
      userId: 'user-1',
    });
  });

  it('creates one fiscal history entry and revalidates dependent pages', async () => {
    createPrismaPortfolioTaxLotMock.mockResolvedValue(createTaxLot());
    const formData = new FormData();

    formData.set('accountId', 'account-1');
    formData.set('kind', 'SECURITY_ACQUISITION');
    formData.set('acquiredAt', '2026-05-10');
    formData.set('costBasisAmount', '1000.00');
    formData.set('feeAmount', '12.50');

    const { createPortfolioTaxHistoryAction } =
      await import('./tax-history-actions');

    await expect(
      createPortfolioTaxHistoryAction(initialCreateState, formData),
    ).resolves.toEqual({
      amountError: null,
      dateError: null,
      message: 'Donnée fiscale ajoutée.',
      quantityError: null,
      status: 'success',
    });
    expect(createPrismaPortfolioTaxLotMock).toHaveBeenCalledWith(
      expect.objectContaining({
        costBasisAmount: '1000.00',
        feeAmount: '12.50',
        kind: 'SECURITY_ACQUISITION',
        metadata: {
          recordedAt: expect.any(String),
          source: 'USER_MANUAL_CORRECTION',
        },
        portfolioAccountId: 'account-1',
        profileId: 'profile-1',
      }),
    );
    expect(revalidatePathMock).toHaveBeenCalledWith('/accounts/account-1');
    expect(revalidatePathMock).toHaveBeenCalledWith('/dashboard');
    expect(revalidatePathMock).toHaveBeenCalledWith('/accounts');
  });

  it('blocks creating fiscal history when the billing quota is reached', async () => {
    assertCanCreateTaxHistoryEntriesMock.mockResolvedValue({
      message: 'Limite de données fiscales atteinte.',
      ok: false,
    });
    const formData = new FormData();

    formData.set('accountId', 'account-1');
    formData.set('kind', 'SECURITY_ACQUISITION');
    formData.set('acquiredAt', '2026-05-10');
    formData.set('costBasisAmount', '1000.00');

    const { createPortfolioTaxHistoryAction } =
      await import('./tax-history-actions');

    await expect(
      createPortfolioTaxHistoryAction(initialCreateState, formData),
    ).resolves.toEqual({
      amountError: null,
      dateError: null,
      message: 'Limite de données fiscales atteinte.',
      quantityError: null,
      status: 'error',
    });

    expect(assertCanCreateTaxHistoryEntriesMock).toHaveBeenCalledWith(
      'profile-1',
      1,
    );
    expect(createPrismaPortfolioTaxLotMock).not.toHaveBeenCalled();
  });

  it('returns validation feedback for invalid creation payloads', async () => {
    const formData = new FormData();

    formData.set('accountId', 'account-1');
    formData.set('kind', 'SECURITY_ACQUISITION');
    formData.set('acquiredAt', 'bad-date');
    formData.set('costBasisAmount', '1000.00');

    const { createPortfolioTaxHistoryAction } =
      await import('./tax-history-actions');

    await expect(
      createPortfolioTaxHistoryAction(initialCreateState, formData),
    ).resolves.toMatchObject({
      dateError: 'La date est invalide.',
      status: 'error',
    });
    expect(createPrismaPortfolioTaxLotMock).not.toHaveBeenCalled();
  });

  it('rejects manual fiscal history rows with zero required amounts', async () => {
    const formData = new FormData();

    formData.set('accountId', 'account-1');
    formData.set('kind', 'SECURITY_ACQUISITION');
    formData.set('acquiredAt', '2026-05-10');
    formData.set('costBasisAmount', '0.00');

    const { createPortfolioTaxHistoryAction } =
      await import('./tax-history-actions');

    await expect(
      createPortfolioTaxHistoryAction(initialCreateState, formData),
    ).resolves.toMatchObject({
      amountError: 'Renseignez un montant valide.',
      message: 'Renseignez un montant valide.',
      status: 'error',
    });
    expect(createPrismaPortfolioTaxLotMock).not.toHaveBeenCalled();
  });

  it('rejects manual fiscal history rows with zero quantities', async () => {
    const formData = new FormData();

    formData.set('accountId', 'account-1');
    formData.set('kind', 'SECURITY_ACQUISITION');
    formData.set('acquiredAt', '2026-05-10');
    formData.set('costBasisAmount', '1000.00');
    formData.set('quantity', '0');

    const { createPortfolioTaxHistoryAction } =
      await import('./tax-history-actions');

    await expect(
      createPortfolioTaxHistoryAction(initialCreateState, formData),
    ).resolves.toMatchObject({
      message: 'Renseignez une quantité valide.',
      quantityError: 'Renseignez une quantité valide.',
      status: 'error',
    });
    expect(createPrismaPortfolioTaxLotMock).not.toHaveBeenCalled();
  });

  it('requires availability date for employee savings payments', async () => {
    const formData = new FormData();

    formData.set('accountId', 'account-1');
    formData.set('kind', 'EMPLOYEE_SAVINGS_PAYMENT');
    formData.set('acquiredAt', '2026-05-10');
    formData.set('amount', '1000.00');

    const { createPortfolioTaxHistoryAction } =
      await import('./tax-history-actions');

    await expect(
      createPortfolioTaxHistoryAction(initialCreateState, formData),
    ).resolves.toMatchObject({
      dateError: 'Renseignez une date de disponibilité.',
      message: 'Renseignez une date de disponibilité.',
      status: 'error',
    });
    expect(createPrismaPortfolioTaxLotMock).not.toHaveBeenCalled();
  });

  it('stores crypto disposal formula inputs as metadata facts', async () => {
    createPrismaPortfolioTaxLotMock.mockResolvedValue(createTaxLot());
    const formData = new FormData();

    formData.set('accountId', 'account-1');
    formData.set('kind', 'CRYPTO_DISPOSAL');
    formData.set('acquiredAt', '2026-05-10');
    formData.set('amount', '5000.00');
    formData.set('feeAmount', '12.50');
    formData.set('globalAcquisitionCostAmount', '25000.00');
    formData.set('globalPortfolioValueBeforeDisposalAmount', '30000.00');

    const { createPortfolioTaxHistoryAction } =
      await import('./tax-history-actions');

    await expect(
      createPortfolioTaxHistoryAction(initialCreateState, formData),
    ).resolves.toMatchObject({ status: 'success' });
    expect(createPrismaPortfolioTaxLotMock).toHaveBeenCalledWith(
      expect.objectContaining({
        amount: '5000.00',
        feeAmount: '12.50',
        kind: 'CRYPTO_DISPOSAL',
        metadata: {
          cryptoDisposal: {
            globalAcquisitionCostAmount: '25000.00',
            globalPortfolioValueBeforeDisposalAmount: '30000.00',
          },
          recordedAt: expect.any(String),
          source: 'USER_MANUAL_CORRECTION',
        },
      }),
    );
  });

  it('deletes one fiscal history entry and revalidates dependent pages', async () => {
    deletePrismaPortfolioTaxLotMock.mockResolvedValue(true);
    const formData = new FormData();

    formData.set('accountId', 'account-1');
    formData.set('taxLotId', 'tax-lot-1');

    const { deletePortfolioTaxHistoryAction } =
      await import('./tax-history-actions');

    await expect(
      deletePortfolioTaxHistoryAction(initialDeleteState, formData),
    ).resolves.toEqual({
      message: 'Donnée fiscale supprimée.',
      status: 'success',
    });
    expect(deletePrismaPortfolioTaxLotMock).toHaveBeenCalledWith({
      accountId: 'account-1',
      profileId: 'profile-1',
      taxLotId: 'tax-lot-1',
    });
  });

  it('updates one fiscal history entry and revalidates dependent pages', async () => {
    updatePrismaPortfolioTaxLotMock.mockResolvedValue(createTaxLot());
    const formData = new FormData();

    formData.set('accountId', 'account-1');
    formData.set('taxLotId', 'tax-lot-1');
    formData.set('kind', 'SECURITY_ACQUISITION');
    formData.set('acquiredAt', '2026-05-11');
    formData.set('costBasisAmount', '1100.00');
    formData.set('feeAmount', '15.00');

    const { updatePortfolioTaxHistoryAction } =
      await import('./tax-history-actions');

    await expect(
      updatePortfolioTaxHistoryAction(initialCreateState, formData),
    ).resolves.toEqual({
      amountError: null,
      dateError: null,
      message: 'Donnée fiscale mise à jour.',
      quantityError: null,
      status: 'success',
    });
    expect(updatePrismaPortfolioTaxLotMock).toHaveBeenCalledWith(
      expect.objectContaining({
        costBasisAmount: '1100.00',
        feeAmount: '15.00',
        metadata: {
          recordedAt: expect.any(String),
          source: 'USER_MANUAL_CORRECTION',
        },
        portfolioAccountId: 'account-1',
        profileId: 'profile-1',
        taxLotId: 'tax-lot-1',
      }),
    );
    expect(revalidatePathMock).toHaveBeenCalledWith('/accounts/account-1');
  });
});

function createTaxLot(): PortfolioTaxLotSummary {
  return {
    acquiredAt: new Date('2026-05-10T00:00:00.000Z'),
    amount: null,
    availableAt: null,
    costBasisAmount: '1000.00',
    createdAt: new Date('2026-05-10T00:00:00.000Z'),
    currency: 'EUR',
    disposedAt: null,
    feeAmount: null,
    id: 'tax-lot-1',
    kind: 'SECURITY_ACQUISITION',
    notes: null,
    portfolioAccountId: 'account-1',
    portfolioPositionId: null,
    productType: null,
    quantity: null,
    socialContributionsPaidAmount: null,
    sourceImportRowId: null,
    sourceTransactionId: null,
    taxableProductAmount: null,
    taxRegime: 'UNKNOWN',
    unitPrice: null,
    updatedAt: new Date('2026-05-10T00:00:00.000Z'),
  };
}
