/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { PORTFOLIO_TRANSACTION_KINDS } from '@/lib/constants/portfolio';
import type { PortfolioTransactionSummary } from '@/lib/types/portfolio';

import type { PortfolioTransactionFormState } from './portfolio-transaction-form-state';

type GetCurrentProfileMock = () => Promise<{
  email: string;
  profile: { displayName: string | null; id: string };
  userId: string;
} | null>;

type FindPrismaPortfolioAccountByIdForProfileMock = (
  profileId: string,
  accountId: string,
) => Promise<{
  id: string;
  name: string;
  kind: string;
  institution: string | null;
  currency: string;
  isArchived: boolean;
  createdAt: Date;
  updatedAt: Date;
} | null>;

type CreatePrismaPortfolioTransactionMock = (input: {
  amount: string;
  currency: string;
  description: string | null;
  executedAt: Date;
  kind: string;
  portfolioAccountId: string;
}) => Promise<PortfolioTransactionSummary>;

type RefreshMock = () => void;

const getCurrentProfileMock =
  jest.fn() as jest.MockedFunction<GetCurrentProfileMock>;
const findPrismaPortfolioAccountByIdForProfileMock =
  jest.fn() as jest.MockedFunction<FindPrismaPortfolioAccountByIdForProfileMock>;
const createPrismaPortfolioTransactionMock =
  jest.fn() as jest.MockedFunction<CreatePrismaPortfolioTransactionMock>;
const refreshMock = jest.fn() as jest.MockedFunction<RefreshMock>;

jest.mock('@/lib/auth/profile-runtime', () => ({
  getCurrentProfile: getCurrentProfileMock,
}));

jest.mock('@/lib/portfolio/portfolio-account-repository', () => ({
  findPrismaPortfolioAccountByIdForProfile:
    findPrismaPortfolioAccountByIdForProfileMock,
}));

jest.mock('@/lib/portfolio/portfolio-transaction-repository', () => ({
  createPrismaPortfolioTransaction: createPrismaPortfolioTransactionMock,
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
    getCurrentProfileMock.mockReset();
    findPrismaPortfolioAccountByIdForProfileMock.mockReset();
    createPrismaPortfolioTransactionMock.mockReset();
    refreshMock.mockReset();
  });

  it('returns a validation error when the amount is invalid', async () => {
    getCurrentProfileMock.mockResolvedValue({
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

  it('returns a success state after creating a valid movement', async () => {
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
    createPrismaPortfolioTransactionMock.mockResolvedValue({
      id: 'transaction-1',
      kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
      amount: '500.00',
      currency: 'EUR',
      description: 'Virement entrant',
      executedAt: new Date('2025-12-06T00:00:00.000Z'),
      createdAt: new Date('2026-01-01T10:00:00.000Z'),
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
    });

    expect(createPrismaPortfolioTransactionMock).toHaveBeenCalledWith({
      portfolioAccountId: 'account-1',
      kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
      amount: '500.00',
      currency: 'EUR',
      description: 'Virement entrant',
      executedAt: new Date('2025-12-06T00:00:00.000Z'),
    });
    expect(refreshMock).toHaveBeenCalled();
  });

  it('returns an error when the target account is not accessible', async () => {
    getCurrentProfileMock.mockResolvedValue({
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
});
