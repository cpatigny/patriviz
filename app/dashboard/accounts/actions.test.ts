/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
import type { PortfolioAccountSummary } from '@/lib/types/portfolio';

import type { CreatePortfolioAccountState } from './actions';

type GetCurrentProfileMock = () => Promise<{
  email: string;
  profile: { displayName: string | null; id: string };
  userId: string;
} | null>;

type CreatePrismaPortfolioAccountMock = (input: {
  currency: string;
  institution: string | null;
  kind: string;
  name: string;
  profileId: string;
}) => Promise<PortfolioAccountSummary>;

type RefreshMock = () => void;

const getCurrentProfileMock =
  jest.fn() as jest.MockedFunction<GetCurrentProfileMock>;
const createPrismaPortfolioAccountMock =
  jest.fn() as jest.MockedFunction<CreatePrismaPortfolioAccountMock>;
const refreshMock = jest.fn() as jest.MockedFunction<RefreshMock>;

jest.mock('@/lib/auth/profile-runtime', () => ({
  getCurrentProfile: getCurrentProfileMock,
}));

jest.mock('@/lib/portfolio/portfolio-account-repository', () => ({
  createPrismaPortfolioAccount: createPrismaPortfolioAccountMock,
}));

jest.mock('next/cache', () => ({
  refresh: refreshMock,
}));

describe('portfolio account actions', () => {
  const initialState: CreatePortfolioAccountState = {
    focusField: null,
    message: null,
    nameError: null,
    status: 'idle',
  };

  beforeEach(() => {
    getCurrentProfileMock.mockReset();
    createPrismaPortfolioAccountMock.mockReset();
    refreshMock.mockReset();
  });

  it('returns a schema validation error when the institution is too long', async () => {
    getCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: {
        displayName: 'Owner',
        id: 'profile-1',
      },
      userId: 'user-1',
    });

    const { createPortfolioAccountAction } = await import('./actions');
    const formData = new FormData();
    formData.set('name', 'PEA principal');
    formData.set('kind', PORTFOLIO_ACCOUNT_KINDS.pea);
    formData.set('institution', 'a'.repeat(121));

    await expect(
      createPortfolioAccountAction(initialState, formData),
    ).resolves.toEqual({
      focusField: null,
      message: 'Le nom de l’établissement dépasse 120 caractères',
      nameError: null,
      status: 'error',
    });

    expect(createPrismaPortfolioAccountMock).not.toHaveBeenCalled();
    expect(refreshMock).not.toHaveBeenCalled();
  });

  it('returns a schema validation error when the account name is too long', async () => {
    getCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: {
        displayName: 'Owner',
        id: 'profile-1',
      },
      userId: 'user-1',
    });

    const { createPortfolioAccountAction } = await import('./actions');
    const formData = new FormData();
    formData.set('name', 'a'.repeat(121));
    formData.set('kind', PORTFOLIO_ACCOUNT_KINDS.pea);

    await expect(
      createPortfolioAccountAction(initialState, formData),
    ).resolves.toEqual({
      focusField: 'name',
      message: 'Le nom du compte dépasse 120 caractères',
      nameError: 'Le nom du compte dépasse 120 caractères',
      status: 'error',
    });

    expect(createPrismaPortfolioAccountMock).not.toHaveBeenCalled();
    expect(refreshMock).not.toHaveBeenCalled();
  });

  it('returns a success state after persisting a valid account', async () => {
    getCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: {
        displayName: 'Owner',
        id: 'profile-1',
      },
      userId: 'user-1',
    });
    createPrismaPortfolioAccountMock.mockResolvedValue({
      id: 'account-1',
      name: 'PEA principal',
      kind: PORTFOLIO_ACCOUNT_KINDS.pea,
      institution: 'Boursobank',
      currency: 'EUR',
      isArchived: false,
      createdAt: new Date('2026-01-01T10:00:00.000Z'),
      updatedAt: new Date('2026-01-01T10:00:00.000Z'),
    });

    const { createPortfolioAccountAction } = await import('./actions');
    const formData = new FormData();
    formData.set('name', 'PEA principal');
    formData.set('kind', PORTFOLIO_ACCOUNT_KINDS.pea);
    formData.set('institution', 'Boursobank');

    await expect(
      createPortfolioAccountAction(initialState, formData),
    ).resolves.toEqual({
      focusField: null,
      message: 'PEA ajouté : PEA principal.',
      nameError: null,
      status: 'success',
    });

    expect(refreshMock).toHaveBeenCalled();
  });
});
