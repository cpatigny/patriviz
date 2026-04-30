/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
import { APP_ROUTES } from '@/lib/constants/routes';
import type { PortfolioAccountSummary } from '@/lib/types/portfolio';

import type {
  ArchivePortfolioAccountState,
  PortfolioAccountFormState,
} from './actions';

type RequireCurrentProfileMock = () => Promise<{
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

type FindPrismaPortfolioAccountByIdForProfileMock = (
  profileId: string,
  accountId: string,
) => Promise<PortfolioAccountSummary | null>;

type UpdatePrismaPortfolioAccountMock = (input: {
  accountId: string;
  institution: string | null;
  kind: string;
  name: string;
}) => Promise<PortfolioAccountSummary>;

type ArchivePrismaPortfolioAccountMock = (accountId: string) => Promise<void>;
type RefreshMock = () => void;
type RedirectMock = (href: string) => never;

const requireCurrentProfileMock =
  jest.fn() as jest.MockedFunction<RequireCurrentProfileMock>;
const createPrismaPortfolioAccountMock =
  jest.fn() as jest.MockedFunction<CreatePrismaPortfolioAccountMock>;
const findPrismaPortfolioAccountByIdForProfileMock =
  jest.fn() as jest.MockedFunction<FindPrismaPortfolioAccountByIdForProfileMock>;
const updatePrismaPortfolioAccountMock =
  jest.fn() as jest.MockedFunction<UpdatePrismaPortfolioAccountMock>;
const archivePrismaPortfolioAccountMock =
  jest.fn() as jest.MockedFunction<ArchivePrismaPortfolioAccountMock>;
const refreshMock = jest.fn() as jest.MockedFunction<RefreshMock>;
const redirectMock = jest.fn() as jest.MockedFunction<RedirectMock>;

jest.mock('@/lib/auth/profile-runtime', () => ({
  requireCurrentProfile: requireCurrentProfileMock,
}));

jest.mock('@/lib/portfolio/portfolio-account-repository', () => ({
  archivePrismaPortfolioAccount: archivePrismaPortfolioAccountMock,
  createPrismaPortfolioAccount: createPrismaPortfolioAccountMock,
  findPrismaPortfolioAccountByIdForProfile:
    findPrismaPortfolioAccountByIdForProfileMock,
  updatePrismaPortfolioAccount: updatePrismaPortfolioAccountMock,
}));

jest.mock('next/cache', () => ({
  refresh: refreshMock,
}));

jest.mock('next/navigation', () => ({
  redirect: redirectMock,
}));

describe('portfolio account actions', () => {
  const initialFormState: PortfolioAccountFormState = {
    focusField: null,
    message: null,
    nameError: null,
    status: 'idle',
  };
  const initialArchiveState: ArchivePortfolioAccountState = {
    message: null,
    status: 'idle',
  };

  beforeEach(() => {
    requireCurrentProfileMock.mockReset();
    createPrismaPortfolioAccountMock.mockReset();
    findPrismaPortfolioAccountByIdForProfileMock.mockReset();
    updatePrismaPortfolioAccountMock.mockReset();
    archivePrismaPortfolioAccountMock.mockReset();
    refreshMock.mockReset();
    redirectMock.mockReset();
  });

  it('returns a schema validation error when the institution is too long', async () => {
    requireCurrentProfileMock.mockResolvedValue({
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
      createPortfolioAccountAction(initialFormState, formData),
    ).resolves.toEqual({
      focusField: null,
      message: 'Le nom de l’établissement dépasse 120 caractères',
      nameError: null,
      status: 'error',
    });
  });

  it('returns a schema validation error when the account kind is invalid on create', async () => {
    requireCurrentProfileMock.mockResolvedValue({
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
    formData.set('kind', 'NOT_A_KIND');

    await expect(
      createPortfolioAccountAction(initialFormState, formData),
    ).resolves.toEqual({
      focusField: null,
      message: 'Le type de compte est invalide',
      nameError: null,
      status: 'error',
    });
  });

  it('returns a schema validation error when the account name is missing on create', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: {
        displayName: 'Owner',
        id: 'profile-1',
      },
      userId: 'user-1',
    });

    const { createPortfolioAccountAction } = await import('./actions');
    const formData = new FormData();
    formData.set('name', '   ');
    formData.set('kind', PORTFOLIO_ACCOUNT_KINDS.pea);

    await expect(
      createPortfolioAccountAction(initialFormState, formData),
    ).resolves.toEqual({
      focusField: 'name',
      message: 'Le nom du compte est requis',
      nameError: 'Le nom du compte est requis',
      status: 'error',
    });
  });

  it('returns a schema validation error when the account name is too long on create', async () => {
    requireCurrentProfileMock.mockResolvedValue({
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
      createPortfolioAccountAction(initialFormState, formData),
    ).resolves.toEqual({
      focusField: 'name',
      message: 'Le nom du compte dépasse 120 caractères',
      nameError: 'Le nom du compte dépasse 120 caractères',
      status: 'error',
    });
  });

  it('returns a success state after creating a valid account', async () => {
    requireCurrentProfileMock.mockResolvedValue({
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
      createPortfolioAccountAction(initialFormState, formData),
    ).resolves.toEqual({
      focusField: null,
      message: 'PEA ajouté : PEA principal.',
      nameError: null,
      status: 'success',
    });

    expect(createPrismaPortfolioAccountMock).toHaveBeenCalledWith({
      currency: 'EUR',
      institution: 'Boursobank',
      kind: PORTFOLIO_ACCOUNT_KINDS.pea,
      name: 'PEA principal',
      profileId: 'profile-1',
    });
    expect(refreshMock).toHaveBeenCalled();
  });

  it('returns a success state after updating a valid account', async () => {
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
      kind: PORTFOLIO_ACCOUNT_KINDS.pea,
      institution: 'Boursobank',
      currency: 'EUR',
      isArchived: false,
      createdAt: new Date('2026-01-01T10:00:00.000Z'),
      updatedAt: new Date('2026-01-01T10:00:00.000Z'),
    });
    updatePrismaPortfolioAccountMock.mockResolvedValue({
      id: 'account-1',
      name: 'PEA long terme',
      kind: PORTFOLIO_ACCOUNT_KINDS.pea,
      institution: 'Fortuneo',
      currency: 'EUR',
      isArchived: false,
      createdAt: new Date('2026-01-01T10:00:00.000Z'),
      updatedAt: new Date('2026-01-02T10:00:00.000Z'),
    });

    const { updatePortfolioAccountAction } = await import('./actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('name', 'PEA long terme');
    formData.set('kind', PORTFOLIO_ACCOUNT_KINDS.pea);
    formData.set('institution', 'Fortuneo');

    await expect(
      updatePortfolioAccountAction(initialFormState, formData),
    ).resolves.toEqual({
      focusField: null,
      message: 'Compte mis à jour : PEA long terme.',
      nameError: null,
      status: 'success',
    });

    expect(updatePrismaPortfolioAccountMock).toHaveBeenCalledWith({
      accountId: 'account-1',
      institution: 'Fortuneo',
      kind: PORTFOLIO_ACCOUNT_KINDS.pea,
      name: 'PEA long terme',
    });
    expect(refreshMock).toHaveBeenCalled();
  });

  it('returns an error when the edited account is not accessible', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: {
        displayName: 'Owner',
        id: 'profile-1',
      },
      userId: 'user-1',
    });
    findPrismaPortfolioAccountByIdForProfileMock.mockResolvedValue(null);

    const { updatePortfolioAccountAction } = await import('./actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('name', 'PEA long terme');
    formData.set('kind', PORTFOLIO_ACCOUNT_KINDS.pea);

    await expect(
      updatePortfolioAccountAction(initialFormState, formData),
    ).resolves.toEqual({
      focusField: null,
      message: "Ce compte d'investissement est introuvable",
      nameError: null,
      status: 'error',
    });
  });

  it('returns a schema validation error when the edited institution is too long', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: {
        displayName: 'Owner',
        id: 'profile-1',
      },
      userId: 'user-1',
    });

    const { updatePortfolioAccountAction } = await import('./actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('name', 'PEA long terme');
    formData.set('kind', PORTFOLIO_ACCOUNT_KINDS.pea);
    formData.set('institution', 'a'.repeat(121));

    await expect(
      updatePortfolioAccountAction(initialFormState, formData),
    ).resolves.toEqual({
      focusField: null,
      message: 'Le nom de l’établissement dépasse 120 caractères',
      nameError: null,
      status: 'error',
    });
  });

  it('returns a schema validation error when the edited account name is missing', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: {
        displayName: 'Owner',
        id: 'profile-1',
      },
      userId: 'user-1',
    });

    const { updatePortfolioAccountAction } = await import('./actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('name', '   ');
    formData.set('kind', PORTFOLIO_ACCOUNT_KINDS.pea);

    await expect(
      updatePortfolioAccountAction(initialFormState, formData),
    ).resolves.toEqual({
      focusField: 'name',
      message: 'Le nom du compte est requis',
      nameError: 'Le nom du compte est requis',
      status: 'error',
    });
  });

  it('returns a schema validation error when the edited account id is invalid', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: {
        displayName: 'Owner',
        id: 'profile-1',
      },
      userId: 'user-1',
    });

    const { updatePortfolioAccountAction } = await import('./actions');
    const formData = new FormData();
    formData.set('accountId', '   ');
    formData.set('name', 'PEA long terme');
    formData.set('kind', PORTFOLIO_ACCOUNT_KINDS.pea);

    await expect(
      updatePortfolioAccountAction(initialFormState, formData),
    ).resolves.toEqual({
      focusField: null,
      message: 'Le compte ciblé est invalide',
      nameError: null,
      status: 'error',
    });
  });

  it('returns an error when the archive payload is invalid', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: {
        displayName: 'Owner',
        id: 'profile-1',
      },
      userId: 'user-1',
    });

    const { archivePortfolioAccountAction } = await import('./actions');
    const formData = new FormData();
    formData.set('accountId', '   ');

    await expect(
      archivePortfolioAccountAction(initialArchiveState, formData),
    ).resolves.toEqual({
      message: 'Le compte ciblé est invalide',
      status: 'error',
    });
  });

  it('redirects to the accounts list after archiving an accessible account', async () => {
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
      kind: PORTFOLIO_ACCOUNT_KINDS.pea,
      institution: 'Boursobank',
      currency: 'EUR',
      isArchived: false,
      createdAt: new Date('2026-01-01T10:00:00.000Z'),
      updatedAt: new Date('2026-01-01T10:00:00.000Z'),
    });
    redirectMock.mockImplementation((href: string) => {
      throw new Error(`NEXT_REDIRECT:${href}`);
    });

    const { archivePortfolioAccountAction } = await import('./actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');

    await expect(
      archivePortfolioAccountAction(initialArchiveState, formData),
    ).rejects.toThrow(`NEXT_REDIRECT:${APP_ROUTES.dashboardAccounts}`);

    expect(archivePrismaPortfolioAccountMock).toHaveBeenCalledWith('account-1');
    expect(refreshMock).toHaveBeenCalled();
    expect(redirectMock).toHaveBeenCalledWith(APP_ROUTES.dashboardAccounts);
  });

  it('returns an error when archiving an inaccessible account', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: {
        displayName: 'Owner',
        id: 'profile-1',
      },
      userId: 'user-1',
    });
    findPrismaPortfolioAccountByIdForProfileMock.mockResolvedValue(null);

    const { archivePortfolioAccountAction } = await import('./actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');

    await expect(
      archivePortfolioAccountAction(initialArchiveState, formData),
    ).resolves.toEqual({
      message: "Ce compte d'investissement est introuvable",
      status: 'error',
    });
  });
});
