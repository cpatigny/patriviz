/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { PORTFOLIO_TRANSACTION_KINDS } from '@/lib/constants/portfolio';
import {
  CREATE_PORTFOLIO_TRANSACTION_ERRORS,
  PortfolioTransactionPersistenceError,
} from '@/lib/portfolio/portfolio-transactions';
import type { PortfolioTransactionSummary } from '@/lib/types/portfolio';

import type { PortfolioTransactionFormState } from '../_components/portfolio-transaction-form-state';

type RequireCurrentProfileMock = () => Promise<{
  email: string;
  profile: { displayName: string | null; id: string };
  userId: string;
} | null>;

type FindPrismaPortfolioAccountByIdForProfileMock = (
  profileId: string,
  accountId: string,
) => Promise<{
  createdAt: Date;
  currency: string;
  id: string;
  institution: string | null;
  isArchived: boolean;
  kind: 'PEA' | 'LIFE_INSURANCE' | 'BROKERAGE' | 'CRYPTO';
  name: string;
  openedAt: Date;
  updatedAt: Date;
} | null>;

type FindPrismaPortfolioPositionByIdForProfileAndAccountMock = (
  profileId: string,
  accountId: string,
  positionId: string,
) => Promise<{
  assetType: 'ETF' | 'STOCK' | 'FUND' | 'BOND' | 'CRYPTO' | 'CASH' | 'OTHER';
  id: string;
  isin: string | null;
  label: string;
  symbol: string | null;
} | null>;

type CreatePrismaPortfolioTransactionMock = (input: {
  amount: string;
  assetIsin: string | null;
  assetLabel: string | null;
  assetSymbol: string | null;
  assetType: string | null;
  currency: string;
  description: string | null;
  executedAt: Date;
  feeAmount: string | null;
  kind: string;
  portfolioAccountId: string;
  portfolioPositionId: string | null;
  profileId: string;
  quantity: string | null;
  unitPrice: string | null;
}) => Promise<PortfolioTransactionSummary>;

type CreatePrismaPortfolioArbitrageMock = (input: {
  source: Parameters<CreatePrismaPortfolioTransactionMock>[0];
  target: Parameters<CreatePrismaPortfolioTransactionMock>[0];
}) => Promise<
  readonly [PortfolioTransactionSummary, PortfolioTransactionSummary]
>;

type FindPrismaPortfolioTransactionByIdForProfileAndAccountMock = (
  profileId: string,
  accountId: string,
  transactionId: string,
) => Promise<PortfolioTransactionSummary | null>;

type FindPrismaEditablePortfolioTransactionByIdForProfileAndAccountMock =
  FindPrismaPortfolioTransactionByIdForProfileAndAccountMock;

type ListPrismaPortfolioTransactionsByAccountIdForProfileMock = (
  profileId: string,
  accountId: string,
) => Promise<PortfolioTransactionSummary[]>;

type UpdatePrismaPortfolioTransactionMock = (
  transactionId: string,
  input: {
    amount: string;
    assetIsin: string | null;
    assetLabel: string | null;
    assetSymbol: string | null;
    assetType: string | null;
    currency: string;
    description: string | null;
    executedAt: Date;
    feeAmount: string | null;
    kind: string;
    portfolioAccountId: string;
    portfolioPositionId: string | null;
    profileId: string;
    quantity: string | null;
    unitPrice: string | null;
  },
) => Promise<PortfolioTransactionSummary | null>;

type DeletePrismaPortfolioTransactionMock = (input: {
  accountId: string;
  profileId: string;
  transactionId: string;
}) => Promise<boolean>;

type RefreshMock = () => void;

const requireCurrentProfileMock =
  jest.fn() as jest.MockedFunction<RequireCurrentProfileMock>;
const findPrismaPortfolioAccountByIdForProfileMock =
  jest.fn() as jest.MockedFunction<FindPrismaPortfolioAccountByIdForProfileMock>;
const findPrismaPortfolioPositionByIdForProfileAndAccountMock =
  jest.fn() as jest.MockedFunction<FindPrismaPortfolioPositionByIdForProfileAndAccountMock>;
const createPrismaPortfolioTransactionMock =
  jest.fn() as jest.MockedFunction<CreatePrismaPortfolioTransactionMock>;
const createPrismaPortfolioArbitrageMock =
  jest.fn() as jest.MockedFunction<CreatePrismaPortfolioArbitrageMock>;
const findPrismaPortfolioTransactionByIdForProfileAndAccountMock =
  jest.fn() as jest.MockedFunction<FindPrismaPortfolioTransactionByIdForProfileAndAccountMock>;
const findPrismaEditablePortfolioTransactionByIdForProfileAndAccountMock =
  jest.fn() as jest.MockedFunction<FindPrismaEditablePortfolioTransactionByIdForProfileAndAccountMock>;
const listPrismaPortfolioTransactionsByAccountIdForProfileMock =
  jest.fn() as jest.MockedFunction<ListPrismaPortfolioTransactionsByAccountIdForProfileMock>;
const updatePrismaPortfolioTransactionMock =
  jest.fn() as jest.MockedFunction<UpdatePrismaPortfolioTransactionMock>;
const deletePrismaPortfolioTransactionMock =
  jest.fn() as jest.MockedFunction<DeletePrismaPortfolioTransactionMock>;
const refreshMock = jest.fn() as jest.MockedFunction<RefreshMock>;
const invalidatePortfolioCachesForAccountMock =
  jest.fn<() => Promise<number>>();
const recomputePortfolioAnalyticsForTouchedAccountsMock =
  jest.fn<() => Promise<unknown>>();
const assertCanCreatePortfolioTransactionsMock =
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
  assertCanCreatePortfolioTransactions:
    assertCanCreatePortfolioTransactionsMock,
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
  findPrismaPortfolioPositionByIdForProfileAndAccount:
    findPrismaPortfolioPositionByIdForProfileAndAccountMock,
}));

jest.mock('@/lib/portfolio/portfolio-transaction-repository', () => ({
  createPrismaPortfolioArbitrage: createPrismaPortfolioArbitrageMock,
  createPrismaPortfolioTransaction: createPrismaPortfolioTransactionMock,
  deletePrismaPortfolioTransaction: deletePrismaPortfolioTransactionMock,
  findPrismaEditablePortfolioTransactionByIdForProfileAndAccount:
    findPrismaEditablePortfolioTransactionByIdForProfileAndAccountMock,
  findPrismaPortfolioTransactionByIdForProfileAndAccount:
    findPrismaPortfolioTransactionByIdForProfileAndAccountMock,
  listPrismaPortfolioTransactionsByAccountIdForProfile:
    listPrismaPortfolioTransactionsByAccountIdForProfileMock,
  listPrismaPortfolioTransactionLedgerByAccountIdForProfile:
    listPrismaPortfolioTransactionsByAccountIdForProfileMock,
  updatePrismaPortfolioTransaction: updatePrismaPortfolioTransactionMock,
}));

jest.mock('next/cache', () => ({
  refresh: refreshMock,
}));

describe('portfolio transaction actions', () => {
  const initialFormState: PortfolioTransactionFormState = {
    amountError: null,
    focusField: null,
    message: null,
    status: 'idle',
  };

  beforeEach(() => {
    requireCurrentProfileMock.mockReset();
    findPrismaPortfolioAccountByIdForProfileMock.mockReset();
    findPrismaPortfolioPositionByIdForProfileAndAccountMock.mockReset();
    createPrismaPortfolioTransactionMock.mockReset();
    createPrismaPortfolioArbitrageMock.mockReset();
    findPrismaEditablePortfolioTransactionByIdForProfileAndAccountMock.mockReset();
    findPrismaPortfolioTransactionByIdForProfileAndAccountMock.mockReset();
    listPrismaPortfolioTransactionsByAccountIdForProfileMock.mockReset();
    listPrismaPortfolioTransactionsByAccountIdForProfileMock.mockResolvedValue(
      [],
    );
    invalidatePortfolioCachesForAccountMock.mockResolvedValue(0);
    recomputePortfolioAnalyticsForTouchedAccountsMock.mockReset();
    recomputePortfolioAnalyticsForTouchedAccountsMock.mockResolvedValue({
      ok: true,
    });
    updatePrismaPortfolioTransactionMock.mockReset();
    deletePrismaPortfolioTransactionMock.mockReset();
    assertCanCreatePortfolioTransactionsMock.mockReset();
    assertCanCreatePortfolioTransactionsMock.mockResolvedValue({ ok: true });
    refreshMock.mockReset();
  });

  it('returns a validation error when the amount is invalid', async () => {
    requireCurrentProfileMock.mockResolvedValue({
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
      openedAt: new Date('2025-12-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T10:00:00.000Z'),
    });

    const { createPortfolioTransactionAction } =
      await import('./transaction-actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('kind', PORTFOLIO_TRANSACTION_KINDS.cashDeposit);
    formData.set('executedAt', '2025-12-06');
    formData.set('amount', '0');

    await expect(
      createPortfolioTransactionAction(initialFormState, formData),
    ).resolves.toEqual({
      amountError:
        'Le montant doit être supérieur à 0 avec 2 décimales maximum',
      focusField: 'amount',
      message: 'Le montant doit être supérieur à 0 avec 2 décimales maximum',
      status: 'error',
    });
  });

  it('returns an error when the account id is invalid before loading the account', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: {
        displayName: 'Owner',
        id: 'profile-1',
      },
      userId: 'user-1',
    });

    const { createPortfolioTransactionAction } =
      await import('./transaction-actions');
    const formData = new FormData();
    formData.set('accountId', '   ');
    formData.set('kind', PORTFOLIO_TRANSACTION_KINDS.cashDeposit);
    formData.set('executedAt', '2025-12-06');
    formData.set('amount', '500');

    await expect(
      createPortfolioTransactionAction(initialFormState, formData),
    ).resolves.toEqual({
      amountError: null,
      focusField: null,
      message: 'Le type d’opération est invalide',
      status: 'error',
    });

    expect(findPrismaPortfolioAccountByIdForProfileMock).not.toHaveBeenCalled();
  });

  it('returns a validation error when the operation date is invalid', async () => {
    requireCurrentProfileMock.mockResolvedValue({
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
      openedAt: new Date('2025-12-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T10:00:00.000Z'),
    });

    const { createPortfolioTransactionAction } =
      await import('./transaction-actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('kind', PORTFOLIO_TRANSACTION_KINDS.cashDeposit);
    formData.set('executedAt', 'invalid-date');
    formData.set('amount', '500');

    await expect(
      createPortfolioTransactionAction(initialFormState, formData),
    ).resolves.toEqual({
      amountError: null,
      focusField: 'executedAt',
      message: 'La date de l’opération est invalide',
      status: 'error',
    });
  });

  it('rejects creating an operation before the account opening date', async () => {
    requireCurrentProfileMock.mockResolvedValue({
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
      openedAt: new Date('2025-12-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T10:00:00.000Z'),
    });

    const { createPortfolioTransactionAction } =
      await import('./transaction-actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('kind', PORTFOLIO_TRANSACTION_KINDS.cashDeposit);
    formData.set('executedAt', '2025-11-30');
    formData.set('amount', '500');

    await expect(
      createPortfolioTransactionAction(initialFormState, formData),
    ).resolves.toEqual({
      amountError: null,
      focusField: 'executedAt',
      message:
        'La date de l’opération ne peut pas être antérieure à l’ouverture du compte',
      status: 'error',
    });

    expect(createPrismaPortfolioTransactionMock).not.toHaveBeenCalled();
  });

  it('rejects creating an operation in the future', async () => {
    requireCurrentProfileMock.mockResolvedValue({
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
      openedAt: new Date('2025-12-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T10:00:00.000Z'),
    });

    const { createPortfolioTransactionAction } =
      await import('./transaction-actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('kind', PORTFOLIO_TRANSACTION_KINDS.cashDeposit);
    formData.set('executedAt', '9999-12-31');
    formData.set('amount', '500');

    await expect(
      createPortfolioTransactionAction(initialFormState, formData),
    ).resolves.toEqual({
      amountError: null,
      focusField: 'executedAt',
      message: 'La date de l’opération ne peut pas être dans le futur',
      status: 'error',
    });

    expect(createPrismaPortfolioTransactionMock).not.toHaveBeenCalled();
  });

  it('returns a validation error when a linked operation omits the position', async () => {
    requireCurrentProfileMock.mockResolvedValue({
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
      openedAt: new Date('2025-12-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T10:00:00.000Z'),
    });

    const { createPortfolioTransactionAction } =
      await import('./transaction-actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('kind', PORTFOLIO_TRANSACTION_KINDS.buy);
    formData.set('executedAt', '2025-12-08');
    formData.set('quantity', '2');
    formData.set('amount', '1024.60');

    await expect(
      createPortfolioTransactionAction(initialFormState, formData),
    ).resolves.toEqual({
      amountError: null,
      focusField: 'positionId',
      message: 'Sélectionnez un support',
      status: 'error',
    });
  });

  it('returns a validation error when the fee amount is invalid', async () => {
    requireCurrentProfileMock.mockResolvedValue({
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
      openedAt: new Date('2025-12-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T10:00:00.000Z'),
    });

    const { createPortfolioTransactionAction } =
      await import('./transaction-actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('kind', PORTFOLIO_TRANSACTION_KINDS.buy);
    formData.set('executedAt', '2025-12-08');
    formData.set('positionId', 'position-1');
    formData.set('quantity', '2');
    formData.set('amount', '1024.60');
    formData.set('feeAmount', '1.999');

    await expect(
      createPortfolioTransactionAction(initialFormState, formData),
    ).resolves.toEqual({
      amountError: null,
      focusField: 'feeAmount',
      message: 'Les frais sont invalides',
      status: 'error',
    });
  });

  it('returns a validation error when the trade amount is invalid', async () => {
    requireCurrentProfileMock.mockResolvedValue({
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
      openedAt: new Date('2025-12-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T10:00:00.000Z'),
    });

    const { createPortfolioTransactionAction } =
      await import('./transaction-actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('kind', PORTFOLIO_TRANSACTION_KINDS.buy);
    formData.set('executedAt', '2025-12-08');
    formData.set('positionId', 'position-1');
    formData.set('quantity', '2');
    formData.set('amount', '0');

    await expect(
      createPortfolioTransactionAction(initialFormState, formData),
    ).resolves.toEqual({
      amountError:
        'Le montant doit être supérieur à 0 avec 2 décimales maximum',
      focusField: 'amount',
      message: 'Le montant doit être supérieur à 0 avec 2 décimales maximum',
      status: 'error',
    });
  });

  it('returns a validation error when the note is too long', async () => {
    requireCurrentProfileMock.mockResolvedValue({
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
      openedAt: new Date('2025-12-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T10:00:00.000Z'),
    });

    const { createPortfolioTransactionAction } =
      await import('./transaction-actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('kind', PORTFOLIO_TRANSACTION_KINDS.cashDeposit);
    formData.set('executedAt', '2025-12-06');
    formData.set('amount', '500');
    formData.set('description', 'a'.repeat(281));

    await expect(
      createPortfolioTransactionAction(initialFormState, formData),
    ).resolves.toEqual({
      amountError: null,
      focusField: null,
      message: 'La note dépasse 160 caractères',
      status: 'error',
    });
  });

  it('blocks creating a transaction for an archived account', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: {
        displayName: 'Owner',
        id: 'profile-1',
      },
      userId: 'user-1',
    });
    findPrismaPortfolioAccountByIdForProfileMock.mockResolvedValue(null);

    const { createPortfolioTransactionAction } =
      await import('./transaction-actions');
    const formData = createCashTransactionFormData();

    await expect(
      createPortfolioTransactionAction(initialFormState, formData),
    ).resolves.toEqual({
      amountError: null,
      focusField: null,
      message: "Ce compte d'investissement est introuvable",
      status: 'error',
    });

    expect(createPrismaPortfolioTransactionMock).not.toHaveBeenCalled();
  });

  it('returns a success state after creating a valid cash operation', async () => {
    requireCurrentProfileMock.mockResolvedValue({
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
      openedAt: new Date('2025-12-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T10:00:00.000Z'),
    });
    createPrismaPortfolioTransactionMock.mockResolvedValue({
      id: 'transaction-1',
      portfolioPositionId: null,
      kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
      amount: '500.00',
      assetIsin: null,
      assetLabel: null,
      assetSymbol: null,
      assetType: null,
      currency: 'EUR',
      description: 'Virement entrant',
      executedAt: new Date('2025-12-06T00:00:00.000Z'),
      feeAmount: null,
      createdAt: new Date('2026-01-01T10:00:00.000Z'),
      quantity: null,
      unitPrice: null,
      updatedAt: new Date('2026-01-01T10:00:00.000Z'),
    });

    const { createPortfolioTransactionAction } =
      await import('./transaction-actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('kind', PORTFOLIO_TRANSACTION_KINDS.cashDeposit);
    formData.set('executedAt', '2025-12-06');
    formData.set('amount', '500');
    formData.set('description', 'Virement entrant');

    await expect(
      createPortfolioTransactionAction(initialFormState, formData),
    ).resolves.toEqual({
      amountError: null,
      focusField: null,
      message: 'Opération ajoutée : Versement',
      status: 'success',
      transaction: expect.objectContaining({
        id: 'transaction-1',
        kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
      }),
    });

    expect(createPrismaPortfolioTransactionMock).toHaveBeenCalledWith({
      portfolioAccountId: 'account-1',
      portfolioPositionId: null,
      kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
      amount: '500.00',
      assetIsin: null,
      assetLabel: null,
      assetSymbol: null,
      assetType: null,
      currency: 'EUR',
      description: 'Virement entrant',
      executedAt: new Date('2025-12-06T00:00:00.000Z'),
      feeAmount: null,
      profileId: 'profile-1',
      quantity: null,
      unitPrice: null,
    });
    expect(assertCanCreatePortfolioTransactionsMock).toHaveBeenCalledWith(
      'profile-1',
      1,
    );
    expect(refreshMock).not.toHaveBeenCalled();
  });

  it('blocks creating an operation when the billing quota is reached', async () => {
    requireCurrentProfileMock.mockResolvedValue({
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
      openedAt: new Date('2025-12-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T10:00:00.000Z'),
    });
    assertCanCreatePortfolioTransactionsMock.mockResolvedValue({
      message: 'Limite d’opérations atteinte.',
      ok: false,
    });

    const { createPortfolioTransactionAction } =
      await import('./transaction-actions');
    const formData = createCashTransactionFormData();

    await expect(
      createPortfolioTransactionAction(initialFormState, formData),
    ).resolves.toEqual({
      amountError: null,
      focusField: null,
      message: 'Limite d’opérations atteinte.',
      status: 'error',
    });

    expect(assertCanCreatePortfolioTransactionsMock).toHaveBeenCalledWith(
      'profile-1',
      1,
    );
    expect(createPrismaPortfolioTransactionMock).not.toHaveBeenCalled();
  });

  it('returns a success state after creating a valid buy operation linked to a position', async () => {
    requireCurrentProfileMock.mockResolvedValue({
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
      openedAt: new Date('2025-12-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T10:00:00.000Z'),
    });
    findPrismaPortfolioPositionByIdForProfileAndAccountMock.mockResolvedValue({
      id: 'position-1',
      label: 'Amundi MSCI World ETF',
      symbol: 'CW8',
      isin: 'LU1681043599',
      assetType: 'ETF',
    });
    createPrismaPortfolioTransactionMock.mockResolvedValue({
      id: 'transaction-2',
      portfolioPositionId: 'position-1',
      kind: PORTFOLIO_TRANSACTION_KINDS.buy,
      amount: '1026.59',
      assetIsin: 'LU1681043599',
      assetLabel: 'Amundi MSCI World ETF',
      assetSymbol: 'CW8',
      assetType: 'ETF',
      currency: 'EUR',
      description: 'Ordre PEA',
      executedAt: new Date('2025-12-08T00:00:00.000Z'),
      feeAmount: '1.99',
      createdAt: new Date('2026-01-01T10:00:00.000Z'),
      quantity: '2.00000000',
      unitPrice: '512.30000000',
      updatedAt: new Date('2026-01-01T10:00:00.000Z'),
    });

    const { createPortfolioTransactionAction } =
      await import('./transaction-actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('kind', PORTFOLIO_TRANSACTION_KINDS.buy);
    formData.set('executedAt', '2025-12-08');
    formData.set('positionId', 'position-1');
    formData.set('quantity', '2');
    formData.set('amount', '1024.60');
    formData.set('feeAmount', '1.99');
    formData.set('description', 'Ordre PEA');

    await expect(
      createPortfolioTransactionAction(initialFormState, formData),
    ).resolves.toEqual({
      amountError: null,
      focusField: null,
      message: 'Opération ajoutée : Achat',
      status: 'success',
      transaction: expect.objectContaining({
        id: 'transaction-2',
        kind: PORTFOLIO_TRANSACTION_KINDS.buy,
        portfolioPositionId: 'position-1',
      }),
    });

    expect(createPrismaPortfolioTransactionMock).toHaveBeenCalledWith({
      portfolioAccountId: 'account-1',
      portfolioPositionId: 'position-1',
      kind: PORTFOLIO_TRANSACTION_KINDS.buy,
      amount: '1026.59',
      assetIsin: 'LU1681043599',
      assetLabel: 'Amundi MSCI World ETF',
      assetSymbol: 'CW8',
      assetType: 'ETF',
      currency: 'EUR',
      description: 'Ordre PEA',
      executedAt: new Date('2025-12-08T00:00:00.000Z'),
      feeAmount: '1.99',
      profileId: 'profile-1',
      quantity: '2.00000000',
      unitPrice: '512.30000000',
    });
  });

  it('returns a success state after creating a paired arbitrage', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: {
        displayName: 'Owner',
        id: 'profile-1',
      },
      userId: 'user-1',
    });
    findPrismaPortfolioAccountByIdForProfileMock.mockResolvedValue({
      id: 'account-1',
      name: 'Assurance-vie',
      kind: 'LIFE_INSURANCE',
      institution: 'Suravenir',
      currency: 'EUR',
      isArchived: false,
      createdAt: new Date('2026-01-01T10:00:00.000Z'),
      openedAt: new Date('2025-12-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T10:00:00.000Z'),
    });
    findPrismaPortfolioPositionByIdForProfileAndAccountMock.mockImplementation(
      async (_profileId, _accountId, positionId) =>
        positionId === 'source-position'
          ? {
              id: 'source-position',
              label: 'Fonds euros Suravenir',
              symbol: null,
              isin: 'FR001400XYZ1',
              assetType: 'FUND',
            }
          : {
              id: 'target-position',
              label: 'OPCVM Monde',
              symbol: null,
              isin: 'FR001400XYZ2',
              assetType: 'FUND',
            },
    );
    listPrismaPortfolioTransactionsByAccountIdForProfileMock.mockResolvedValue([
      {
        id: 'opening-1',
        portfolioPositionId: 'source-position',
        kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
        amount: '1500.00',
        assetIsin: 'FR001400XYZ1',
        assetLabel: 'Fonds euros Suravenir',
        assetSymbol: null,
        assetType: 'FUND',
        currency: 'EUR',
        description: null,
        executedAt: new Date('2026-01-01T00:00:00.000Z'),
        feeAmount: null,
        createdAt: new Date('2026-01-01T10:00:00.000Z'),
        quantity: null,
        unitPrice: null,
        updatedAt: new Date('2026-01-01T10:00:00.000Z'),
      },
    ]);
    const sourceTransaction = {
      id: 'arbitrage-out-1',
      portfolioPositionId: 'source-position',
      kind: PORTFOLIO_TRANSACTION_KINDS.arbitrageOut,
      amount: '1000.00',
      assetIsin: 'FR001400XYZ1',
      assetLabel: 'Fonds euros Suravenir',
      assetSymbol: null,
      assetType: 'FUND',
      currency: 'EUR',
      description: 'Arbitrage vers UC',
      executedAt: new Date('2026-05-02T00:00:00.000Z'),
      feeAmount: '5.00',
      createdAt: new Date('2026-05-02T10:00:00.000Z'),
      quantity: null,
      unitPrice: null,
      updatedAt: new Date('2026-05-02T10:00:00.000Z'),
    } satisfies PortfolioTransactionSummary;
    const targetTransaction = {
      ...sourceTransaction,
      id: 'arbitrage-in-1',
      portfolioPositionId: 'target-position',
      kind: PORTFOLIO_TRANSACTION_KINDS.arbitrageIn,
      amount: '995.00',
      assetIsin: 'FR001400XYZ2',
      assetLabel: 'OPCVM Monde',
      feeAmount: null,
    } satisfies PortfolioTransactionSummary;

    createPrismaPortfolioArbitrageMock.mockResolvedValue([
      sourceTransaction,
      targetTransaction,
    ]);

    const { createPortfolioArbitrageAction } =
      await import('./transaction-actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('sourcePositionId', 'source-position');
    formData.set('targetPositionId', 'target-position');
    formData.set('executedAt', '2026-05-02');
    formData.set('amount', '1000');
    formData.set('feeAmount', '5');
    formData.set('description', 'Arbitrage vers UC');

    await expect(
      createPortfolioArbitrageAction(initialFormState, formData),
    ).resolves.toEqual({
      amountError: null,
      focusField: null,
      message: 'Arbitrage ajouté',
      status: 'success',
      transaction: sourceTransaction,
      transactions: [sourceTransaction, targetTransaction],
    });

    expect(createPrismaPortfolioArbitrageMock).toHaveBeenCalledWith({
      source: expect.objectContaining({
        amount: '1000.00',
        feeAmount: '5.00',
        kind: PORTFOLIO_TRANSACTION_KINDS.arbitrageOut,
        portfolioPositionId: 'source-position',
      }),
      target: expect.objectContaining({
        amount: '995.00',
        feeAmount: null,
        kind: PORTFOLIO_TRANSACTION_KINDS.arbitrageIn,
        portfolioPositionId: 'target-position',
      }),
    });
    expect(assertCanCreatePortfolioTransactionsMock).toHaveBeenCalledWith(
      'profile-1',
      2,
    );
  });

  it('blocks creating an arbitrage when two operation slots are unavailable', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: {
        displayName: 'Owner',
        id: 'profile-1',
      },
      userId: 'user-1',
    });
    findPrismaPortfolioAccountByIdForProfileMock.mockResolvedValue({
      id: 'account-1',
      name: 'Assurance-vie',
      kind: 'LIFE_INSURANCE',
      institution: 'Suravenir',
      currency: 'EUR',
      isArchived: false,
      createdAt: new Date('2026-01-01T10:00:00.000Z'),
      openedAt: new Date('2025-12-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T10:00:00.000Z'),
    });
    assertCanCreatePortfolioTransactionsMock.mockResolvedValue({
      message: 'Limite d’opérations atteinte.',
      ok: false,
    });

    const { createPortfolioArbitrageAction } =
      await import('./transaction-actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('sourcePositionId', 'source-position');
    formData.set('targetPositionId', 'target-position');
    formData.set('executedAt', '2026-05-02');
    formData.set('amount', '1000');

    await expect(
      createPortfolioArbitrageAction(initialFormState, formData),
    ).resolves.toEqual({
      amountError: null,
      focusField: null,
      message: 'Limite d’opérations atteinte.',
      status: 'error',
    });

    expect(assertCanCreatePortfolioTransactionsMock).toHaveBeenCalledWith(
      'profile-1',
      2,
    );
    expect(createPrismaPortfolioArbitrageMock).not.toHaveBeenCalled();
  });

  it('rejects creating an arbitrage before the account opening date', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: {
        displayName: 'Owner',
        id: 'profile-1',
      },
      userId: 'user-1',
    });
    findPrismaPortfolioAccountByIdForProfileMock.mockResolvedValue({
      id: 'account-1',
      name: 'Assurance-vie',
      kind: 'LIFE_INSURANCE',
      institution: 'Suravenir',
      currency: 'EUR',
      isArchived: false,
      createdAt: new Date('2026-01-01T10:00:00.000Z'),
      openedAt: new Date('2025-12-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T10:00:00.000Z'),
    });

    const { createPortfolioArbitrageAction } =
      await import('./transaction-actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('sourcePositionId', 'source-position');
    formData.set('targetPositionId', 'target-position');
    formData.set('executedAt', '2025-11-30');
    formData.set('amount', '1000');
    formData.set('feeAmount', '5');

    await expect(
      createPortfolioArbitrageAction(initialFormState, formData),
    ).resolves.toEqual({
      amountError: null,
      focusField: 'executedAt',
      message:
        'La date de l’opération ne peut pas être antérieure à l’ouverture du compte',
      status: 'error',
    });

    expect(createPrismaPortfolioArbitrageMock).not.toHaveBeenCalled();
  });

  it('rejects creating an arbitrage in the future', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: {
        displayName: 'Owner',
        id: 'profile-1',
      },
      userId: 'user-1',
    });
    findPrismaPortfolioAccountByIdForProfileMock.mockResolvedValue({
      id: 'account-1',
      name: 'Assurance-vie',
      kind: 'LIFE_INSURANCE',
      institution: 'Suravenir',
      currency: 'EUR',
      isArchived: false,
      createdAt: new Date('2026-01-01T10:00:00.000Z'),
      openedAt: new Date('2025-12-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T10:00:00.000Z'),
    });

    const { createPortfolioArbitrageAction } =
      await import('./transaction-actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('sourcePositionId', 'source-position');
    formData.set('targetPositionId', 'target-position');
    formData.set('executedAt', '9999-12-31');
    formData.set('amount', '1000');
    formData.set('feeAmount', '5');

    await expect(
      createPortfolioArbitrageAction(initialFormState, formData),
    ).resolves.toEqual({
      amountError: null,
      focusField: 'executedAt',
      message: 'La date de l’opération ne peut pas être dans le futur',
      status: 'error',
    });

    expect(createPrismaPortfolioArbitrageMock).not.toHaveBeenCalled();
  });

  it('returns an error when the target account is not accessible', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: {
        displayName: 'Owner',
        id: 'profile-1',
      },
      userId: 'user-1',
    });
    findPrismaPortfolioAccountByIdForProfileMock.mockResolvedValue(null);

    const { createPortfolioTransactionAction } =
      await import('./transaction-actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('kind', PORTFOLIO_TRANSACTION_KINDS.cashDeposit);
    formData.set('executedAt', '2025-12-06');
    formData.set('amount', '500');

    await expect(
      createPortfolioTransactionAction(initialFormState, formData),
    ).resolves.toEqual({
      amountError: null,
      focusField: null,
      message: "Ce compte d'investissement est introuvable",
      status: 'error',
    });
  });

  it('returns an error when the linked position is not accessible', async () => {
    requireCurrentProfileMock.mockResolvedValue({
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
      openedAt: new Date('2025-12-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T10:00:00.000Z'),
    });
    findPrismaPortfolioPositionByIdForProfileAndAccountMock.mockResolvedValue(
      null,
    );

    const { createPortfolioTransactionAction } =
      await import('./transaction-actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('kind', PORTFOLIO_TRANSACTION_KINDS.buy);
    formData.set('executedAt', '2025-12-08');
    formData.set('positionId', 'position-1');
    formData.set('quantity', '2');
    formData.set('amount', '1024.60');

    await expect(
      createPortfolioTransactionAction(initialFormState, formData),
    ).resolves.toEqual({
      amountError: null,
      focusField: 'positionId',
      message: 'Ce support est introuvable',
      status: 'error',
    });
  });

  it('returns a validation error when the amount is invalid for an assurance-vie trade', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: {
        displayName: 'Owner',
        id: 'profile-1',
      },
      userId: 'user-1',
    });
    findPrismaPortfolioAccountByIdForProfileMock.mockResolvedValue({
      id: 'account-1',
      name: 'Assurance-vie principale',
      kind: 'LIFE_INSURANCE',
      institution: 'Spirica',
      currency: 'EUR',
      isArchived: false,
      createdAt: new Date('2026-01-01T10:00:00.000Z'),
      openedAt: new Date('2025-12-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T10:00:00.000Z'),
    });

    const { createPortfolioTransactionAction } =
      await import('./transaction-actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('kind', PORTFOLIO_TRANSACTION_KINDS.buy);
    formData.set('executedAt', '2025-12-08');
    formData.set('positionId', 'position-1');
    formData.set('amount', '0');

    await expect(
      createPortfolioTransactionAction(initialFormState, formData),
    ).resolves.toEqual({
      amountError:
        'Le montant doit être supérieur à 0 avec 2 décimales maximum',
      focusField: 'amount',
      message: 'Le montant doit être supérieur à 0 avec 2 décimales maximum',
      status: 'error',
    });
  });

  it('rejects a fractional quantity for a PEA buy', async () => {
    requireCurrentProfileMock.mockResolvedValue({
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
      openedAt: new Date('2025-12-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T10:00:00.000Z'),
    });

    const { createPortfolioTransactionAction } =
      await import('./transaction-actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('kind', PORTFOLIO_TRANSACTION_KINDS.buy);
    formData.set('executedAt', '2025-12-08');
    formData.set('positionId', 'position-1');
    formData.set('quantity', '0.1');
    formData.set('amount', '1024.60');

    await expect(
      createPortfolioTransactionAction(initialFormState, formData),
    ).resolves.toEqual({
      amountError: null,
      focusField: 'quantity',
      message: 'La quantité doit être supérieure à 0',
      status: 'error',
    });
  });

  it('rejects an operation kind that is invalid for the target account kind', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: {
        displayName: 'Owner',
        id: 'profile-1',
      },
      userId: 'user-1',
    });
    findPrismaPortfolioAccountByIdForProfileMock.mockResolvedValue({
      id: 'account-1',
      name: 'Compte crypto',
      kind: 'CRYPTO',
      institution: 'Coinbase',
      currency: 'EUR',
      isArchived: false,
      createdAt: new Date('2026-01-01T10:00:00.000Z'),
      openedAt: new Date('2025-12-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T10:00:00.000Z'),
    });

    const { createPortfolioTransactionAction } =
      await import('./transaction-actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('kind', PORTFOLIO_TRANSACTION_KINDS.dividend);
    formData.set('executedAt', '2025-12-15');
    formData.set('positionId', 'position-1');
    formData.set('amount', '18');

    await expect(
      createPortfolioTransactionAction(initialFormState, formData),
    ).resolves.toEqual({
      amountError: null,
      focusField: null,
      message: 'Le type d’opération est invalide',
      status: 'error',
    });
  });
  it('returns an error when the edited transaction is not accessible', async () => {
    requireCurrentProfileMock.mockResolvedValue({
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
      openedAt: new Date('2025-12-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T10:00:00.000Z'),
    });
    findPrismaEditablePortfolioTransactionByIdForProfileAndAccountMock.mockResolvedValue(
      null,
    );

    const { updatePortfolioTransactionAction } =
      await import('./transaction-actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('transactionId', 'transaction-1');
    formData.set('kind', PORTFOLIO_TRANSACTION_KINDS.cashDeposit);
    formData.set('executedAt', '2025-12-06');
    formData.set('amount', '500');

    await expect(
      updatePortfolioTransactionAction(initialFormState, formData),
    ).resolves.toEqual({
      amountError: null,
      focusField: null,
      message: 'Cette opération est introuvable',
      status: 'error',
    });
  });

  it('rejects updating an operation before the account opening date', async () => {
    requireCurrentProfileMock.mockResolvedValue({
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
      openedAt: new Date('2025-12-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T10:00:00.000Z'),
    });
    findPrismaEditablePortfolioTransactionByIdForProfileAndAccountMock.mockResolvedValue(
      {
        id: 'transaction-1',
        portfolioPositionId: null,
        kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
        amount: '500.00',
        assetIsin: null,
        assetLabel: null,
        assetSymbol: null,
        assetType: null,
        currency: 'EUR',
        description: 'Virement entrant',
        executedAt: new Date('2025-12-06T00:00:00.000Z'),
        feeAmount: null,
        createdAt: new Date('2026-01-01T10:00:00.000Z'),
        quantity: null,
        unitPrice: null,
        updatedAt: new Date('2026-01-01T10:00:00.000Z'),
      },
    );

    const { updatePortfolioTransactionAction } =
      await import('./transaction-actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('transactionId', 'transaction-1');
    formData.set('kind', PORTFOLIO_TRANSACTION_KINDS.cashDeposit);
    formData.set('executedAt', '2025-11-30');
    formData.set('amount', '500');

    await expect(
      updatePortfolioTransactionAction(initialFormState, formData),
    ).resolves.toEqual({
      amountError: null,
      focusField: 'executedAt',
      message:
        'La date de l’opération ne peut pas être antérieure à l’ouverture du compte',
      status: 'error',
    });

    expect(updatePrismaPortfolioTransactionMock).not.toHaveBeenCalled();
  });

  it('rejects updating an operation in the future', async () => {
    requireCurrentProfileMock.mockResolvedValue({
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
      openedAt: new Date('2025-12-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T10:00:00.000Z'),
    });
    findPrismaEditablePortfolioTransactionByIdForProfileAndAccountMock.mockResolvedValue(
      {
        id: 'transaction-1',
        portfolioPositionId: null,
        kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
        amount: '500.00',
        assetIsin: null,
        assetLabel: null,
        assetSymbol: null,
        assetType: null,
        currency: 'EUR',
        description: 'Virement entrant',
        executedAt: new Date('2025-12-06T00:00:00.000Z'),
        feeAmount: null,
        createdAt: new Date('2026-01-01T10:00:00.000Z'),
        quantity: null,
        unitPrice: null,
        updatedAt: new Date('2026-01-01T10:00:00.000Z'),
      },
    );

    const { updatePortfolioTransactionAction } =
      await import('./transaction-actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('transactionId', 'transaction-1');
    formData.set('kind', PORTFOLIO_TRANSACTION_KINDS.cashDeposit);
    formData.set('executedAt', '9999-12-31');
    formData.set('amount', '500');

    await expect(
      updatePortfolioTransactionAction(initialFormState, formData),
    ).resolves.toEqual({
      amountError: null,
      focusField: 'executedAt',
      message: 'La date de l’opération ne peut pas être dans le futur',
      status: 'error',
    });

    expect(updatePrismaPortfolioTransactionMock).not.toHaveBeenCalled();
  });

  it('updates a transaction that keeps its archived linked position', async () => {
    requireCurrentProfileMock.mockResolvedValue({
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
      openedAt: new Date('2025-12-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T10:00:00.000Z'),
    });
    findPrismaEditablePortfolioTransactionByIdForProfileAndAccountMock.mockResolvedValue(
      {
        id: 'transaction-1',
        portfolioPositionId: 'archived-position-1',
        kind: PORTFOLIO_TRANSACTION_KINDS.buy,
        amount: '3405.00',
        assetIsin: null,
        assetLabel: 'SCPI Corum Origin',
        assetSymbol: null,
        assetType: 'SCPI',
        currency: 'EUR',
        description: 'Souscription',
        executedAt: new Date('2025-12-06T00:00:00.000Z'),
        feeAmount: null,
        createdAt: new Date('2026-01-01T10:00:00.000Z'),
        quantity: '3.00000000',
        unitPrice: '1135.00000000',
        updatedAt: new Date('2026-01-01T10:00:00.000Z'),
      },
    );
    findPrismaPortfolioPositionByIdForProfileAndAccountMock.mockResolvedValue(
      null,
    );
    updatePrismaPortfolioTransactionMock.mockResolvedValue({
      id: 'transaction-1',
      portfolioPositionId: 'archived-position-1',
      kind: PORTFOLIO_TRANSACTION_KINDS.buy,
      amount: '4540.00',
      assetIsin: null,
      assetLabel: 'SCPI Corum Origin',
      assetSymbol: null,
      assetType: 'SCPI',
      currency: 'EUR',
      description: 'Souscription ajustée',
      executedAt: new Date('2025-12-07T00:00:00.000Z'),
      feeAmount: null,
      createdAt: new Date('2026-01-01T10:00:00.000Z'),
      quantity: '4.00000000',
      unitPrice: '1135.00000000',
      updatedAt: new Date('2026-01-02T10:00:00.000Z'),
    });

    const { updatePortfolioTransactionAction } =
      await import('./transaction-actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('transactionId', 'transaction-1');
    formData.set('kind', PORTFOLIO_TRANSACTION_KINDS.buy);
    formData.set('executedAt', '2025-12-07');
    formData.set('positionId', 'archived-position-1');
    formData.set('quantity', '4');
    formData.set('amount', '4540');
    formData.set('description', 'Souscription ajustée');

    await expect(
      updatePortfolioTransactionAction(initialFormState, formData),
    ).resolves.toEqual({
      amountError: null,
      focusField: null,
      message: 'Opération mise à jour : Achat',
      status: 'success',
      transaction: expect.objectContaining({
        id: 'transaction-1',
        portfolioPositionId: 'archived-position-1',
      }),
    });

    expect(updatePrismaPortfolioTransactionMock).toHaveBeenCalledWith(
      'transaction-1',
      {
        portfolioAccountId: 'account-1',
        portfolioPositionId: 'archived-position-1',
        kind: PORTFOLIO_TRANSACTION_KINDS.buy,
        amount: '4540.00',
        assetIsin: null,
        assetLabel: 'SCPI Corum Origin',
        assetSymbol: null,
        assetType: 'SCPI',
        currency: 'EUR',
        description: 'Souscription ajustée',
        executedAt: new Date('2025-12-07T00:00:00.000Z'),
        feeAmount: null,
        profileId: 'profile-1',
        quantity: '4.00000000',
        unitPrice: '1135.00000000',
      },
    );
  });

  it('blocks editing a transaction for an archived account', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: {
        displayName: 'Owner',
        id: 'profile-1',
      },
      userId: 'user-1',
    });
    findPrismaPortfolioAccountByIdForProfileMock.mockResolvedValue(null);

    const { updatePortfolioTransactionAction } =
      await import('./transaction-actions');
    const formData = createCashTransactionFormData();
    formData.set('transactionId', 'transaction-1');

    await expect(
      updatePortfolioTransactionAction(initialFormState, formData),
    ).resolves.toEqual({
      amountError: null,
      focusField: null,
      message: "Ce compte d'investissement est introuvable",
      status: 'error',
    });

    expect(
      findPrismaEditablePortfolioTransactionByIdForProfileAndAccountMock,
    ).not.toHaveBeenCalled();
    expect(updatePrismaPortfolioTransactionMock).not.toHaveBeenCalled();
  });

  it('returns a success state after updating a valid transaction', async () => {
    requireCurrentProfileMock.mockResolvedValue({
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
      openedAt: new Date('2025-12-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T10:00:00.000Z'),
    });
    findPrismaEditablePortfolioTransactionByIdForProfileAndAccountMock.mockResolvedValue(
      {
        id: 'transaction-1',
        portfolioPositionId: null,
        kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
        amount: '500.00',
        assetIsin: null,
        assetLabel: null,
        assetSymbol: null,
        assetType: null,
        currency: 'EUR',
        description: 'Virement entrant',
        executedAt: new Date('2025-12-06T00:00:00.000Z'),
        feeAmount: null,
        createdAt: new Date('2026-01-01T10:00:00.000Z'),
        quantity: null,
        unitPrice: null,
        updatedAt: new Date('2026-01-01T10:00:00.000Z'),
      },
    );
    updatePrismaPortfolioTransactionMock.mockResolvedValue({
      id: 'transaction-1',
      portfolioPositionId: null,
      kind: PORTFOLIO_TRANSACTION_KINDS.cashWithdrawal,
      amount: '200.00',
      assetIsin: null,
      assetLabel: null,
      assetSymbol: null,
      assetType: null,
      currency: 'EUR',
      description: 'Retrait',
      executedAt: new Date('2025-12-07T00:00:00.000Z'),
      feeAmount: null,
      createdAt: new Date('2026-01-01T10:00:00.000Z'),
      quantity: null,
      unitPrice: null,
      updatedAt: new Date('2026-01-02T10:00:00.000Z'),
    });

    const { updatePortfolioTransactionAction } =
      await import('./transaction-actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('transactionId', 'transaction-1');
    formData.set('kind', PORTFOLIO_TRANSACTION_KINDS.cashWithdrawal);
    formData.set('executedAt', '2025-12-07');
    formData.set('amount', '200');
    formData.set('description', 'Retrait');

    await expect(
      updatePortfolioTransactionAction(initialFormState, formData),
    ).resolves.toEqual({
      amountError: null,
      focusField: null,
      message: 'Opération mise à jour : Retrait',
      status: 'success',
      transaction: expect.objectContaining({
        id: 'transaction-1',
        kind: PORTFOLIO_TRANSACTION_KINDS.cashWithdrawal,
      }),
    });

    expect(updatePrismaPortfolioTransactionMock).toHaveBeenCalledWith(
      'transaction-1',
      expect.objectContaining({
        amount: '200.00',
        kind: PORTFOLIO_TRANSACTION_KINDS.cashWithdrawal,
      }),
    );
    expect(refreshMock).not.toHaveBeenCalled();
  });

  it('returns an error when deleting a transaction without a valid id', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: {
        displayName: 'Owner',
        id: 'profile-1',
      },
      userId: 'user-1',
    });

    const { deletePortfolioTransactionAction } =
      await import('./transaction-actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('transactionId', '   ');

    await expect(
      deletePortfolioTransactionAction(undefined, formData),
    ).resolves.toEqual({
      message: 'Cette opération est introuvable',
      status: 'error',
    });
  });

  it('returns an error when deleting an inaccessible transaction', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: {
        displayName: 'Owner',
        id: 'profile-1',
      },
      userId: 'user-1',
    });
    findPrismaEditablePortfolioTransactionByIdForProfileAndAccountMock.mockResolvedValue(
      null,
    );

    const { deletePortfolioTransactionAction } =
      await import('./transaction-actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('transactionId', 'transaction-1');

    await expect(
      deletePortfolioTransactionAction(undefined, formData),
    ).resolves.toEqual({
      message: 'Cette opération est introuvable',
      status: 'error',
    });

    expect(deletePrismaPortfolioTransactionMock).not.toHaveBeenCalled();
  });

  it('blocks deleting a transaction for an archived account', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: {
        displayName: 'Owner',
        id: 'profile-1',
      },
      userId: 'user-1',
    });
    findPrismaEditablePortfolioTransactionByIdForProfileAndAccountMock.mockResolvedValue(
      null,
    );

    const { deletePortfolioTransactionAction } =
      await import('./transaction-actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('transactionId', 'transaction-1');

    await expect(
      deletePortfolioTransactionAction(undefined, formData),
    ).resolves.toEqual({
      message: 'Cette opération est introuvable',
      status: 'error',
    });

    expect(deletePrismaPortfolioTransactionMock).not.toHaveBeenCalled();
  });

  it('deletes a transaction linked to an archived position', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: {
        displayName: 'Owner',
        id: 'profile-1',
      },
      userId: 'user-1',
    });
    findPrismaEditablePortfolioTransactionByIdForProfileAndAccountMock.mockResolvedValue(
      {
        id: 'transaction-1',
        portfolioPositionId: 'archived-position-1',
        kind: PORTFOLIO_TRANSACTION_KINDS.buy,
        amount: '4540.00',
        assetIsin: null,
        assetLabel: 'SCPI Corum Origin',
        assetSymbol: null,
        assetType: 'SCPI',
        currency: 'EUR',
        description: 'Souscription',
        executedAt: new Date('2025-12-07T00:00:00.000Z'),
        feeAmount: null,
        createdAt: new Date('2026-01-01T10:00:00.000Z'),
        quantity: '4.00000000',
        unitPrice: '1135.00000000',
        updatedAt: new Date('2026-01-02T10:00:00.000Z'),
      },
    );
    deletePrismaPortfolioTransactionMock.mockResolvedValue(true);

    const { deletePortfolioTransactionAction } =
      await import('./transaction-actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('transactionId', 'transaction-1');

    await expect(
      deletePortfolioTransactionAction(undefined, formData),
    ).resolves.toEqual({
      deletedTransactionId: 'transaction-1',
      message: 'Opération supprimée : Achat',
      status: 'success',
    });

    expect(deletePrismaPortfolioTransactionMock).toHaveBeenCalledWith({
      accountId: 'account-1',
      profileId: 'profile-1',
      transactionId: 'transaction-1',
    });
  });

  it('returns a success state after deleting an accessible transaction', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: {
        displayName: 'Owner',
        id: 'profile-1',
      },
      userId: 'user-1',
    });
    findPrismaEditablePortfolioTransactionByIdForProfileAndAccountMock.mockResolvedValue(
      {
        id: 'transaction-1',
        portfolioPositionId: null,
        kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
        amount: '500.00',
        assetIsin: null,
        assetLabel: null,
        assetSymbol: null,
        assetType: null,
        currency: 'EUR',
        description: 'Virement entrant',
        executedAt: new Date('2025-12-06T00:00:00.000Z'),
        feeAmount: null,
        createdAt: new Date('2026-01-01T10:00:00.000Z'),
        quantity: null,
        unitPrice: null,
        updatedAt: new Date('2026-01-01T10:00:00.000Z'),
      },
    );
    deletePrismaPortfolioTransactionMock.mockResolvedValue(true);

    const { deletePortfolioTransactionAction } =
      await import('./transaction-actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('transactionId', 'transaction-1');

    await expect(
      deletePortfolioTransactionAction(undefined, formData),
    ).resolves.toEqual({
      deletedTransactionId: 'transaction-1',
      message: 'Opération supprimée : Versement',
      status: 'success',
    });

    expect(deletePrismaPortfolioTransactionMock).toHaveBeenCalledWith({
      accountId: 'account-1',
      profileId: 'profile-1',
      transactionId: 'transaction-1',
    });
    expect(refreshMock).not.toHaveBeenCalled();
  });

  it('returns an error when scoped transaction deletion no longer matches', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: {
        displayName: 'Owner',
        id: 'profile-1',
      },
      userId: 'user-1',
    });
    findPrismaEditablePortfolioTransactionByIdForProfileAndAccountMock.mockResolvedValue(
      {
        id: 'transaction-1',
        portfolioPositionId: null,
        kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
        amount: '500.00',
        assetIsin: null,
        assetLabel: null,
        assetSymbol: null,
        assetType: null,
        currency: 'EUR',
        description: 'Virement entrant',
        executedAt: new Date('2025-12-06T00:00:00.000Z'),
        feeAmount: null,
        createdAt: new Date('2026-01-01T10:00:00.000Z'),
        quantity: null,
        unitPrice: null,
        updatedAt: new Date('2026-01-01T10:00:00.000Z'),
      },
    );
    deletePrismaPortfolioTransactionMock.mockResolvedValue(false);

    const { deletePortfolioTransactionAction } =
      await import('./transaction-actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('transactionId', 'transaction-1');

    await expect(
      deletePortfolioTransactionAction(undefined, formData),
    ).resolves.toEqual({
      message: 'Cette opération est introuvable',
      status: 'error',
    });
  });

  it('returns an error when deleting a transaction would make holdings negative', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: {
        displayName: 'Owner',
        id: 'profile-1',
      },
      userId: 'user-1',
    });
    findPrismaEditablePortfolioTransactionByIdForProfileAndAccountMock.mockResolvedValue(
      {
        id: 'transaction-1',
        portfolioPositionId: 'position-1',
        kind: PORTFOLIO_TRANSACTION_KINDS.buy,
        amount: '500.00',
        assetIsin: null,
        assetLabel: 'Amundi MSCI World ETF',
        assetSymbol: 'CW8',
        assetType: 'ETF',
        currency: 'EUR',
        description: 'Achat initial',
        executedAt: new Date('2025-12-06T00:00:00.000Z'),
        feeAmount: null,
        createdAt: new Date('2026-01-01T10:00:00.000Z'),
        quantity: '1.00000000',
        unitPrice: '500.00000000',
        updatedAt: new Date('2026-01-01T10:00:00.000Z'),
      },
    );
    deletePrismaPortfolioTransactionMock.mockRejectedValue(
      new PortfolioTransactionPersistenceError(
        CREATE_PORTFOLIO_TRANSACTION_ERRORS.sellExceedsHolding,
      ),
    );

    const { deletePortfolioTransactionAction } =
      await import('./transaction-actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('transactionId', 'transaction-1');

    await expect(
      deletePortfolioTransactionAction(undefined, formData),
    ).resolves.toEqual({
      message: 'Cette modification rendrait une détention négative',
      status: 'error',
    });
  });
});

function createCashTransactionFormData() {
  const formData = new FormData();
  formData.set('accountId', 'account-1');
  formData.set('kind', PORTFOLIO_TRANSACTION_KINDS.cashDeposit);
  formData.set('executedAt', '2025-12-06');
  formData.set('amount', '500');

  return formData;
}
