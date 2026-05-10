/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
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
  openedAt: Date;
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
  openedAt: Date;
  profileId: string;
}) => Promise<PortfolioAccountSummary | null>;

type ArchivePrismaPortfolioAccountMock = (input: {
  accountId: string;
  profileId: string;
}) => Promise<boolean>;
type RestorePrismaPortfolioAccountMock = (input: {
  accountId: string;
  profileId: string;
}) => Promise<boolean>;
type DeletePrismaPortfolioAccountMock = (input: {
  accountId: string;
  confirmationName: string;
  profileId: string;
}) => Promise<boolean>;
type CountPrismaPortfolioAccountLinkedDataMock = (
  accountId: string,
) => Promise<number>;
type CountPrismaPortfolioAccountDeletionBlockingDataMock = (
  accountId: string,
  accountKind: string,
) => Promise<number>;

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
const findPrismaArchivedPortfolioAccountByIdForProfileMock =
  jest.fn() as jest.MockedFunction<FindPrismaPortfolioAccountByIdForProfileMock>;
const restorePrismaPortfolioAccountMock =
  jest.fn() as jest.MockedFunction<RestorePrismaPortfolioAccountMock>;
const countPrismaPortfolioAccountLinkedDataMock =
  jest.fn() as jest.MockedFunction<CountPrismaPortfolioAccountLinkedDataMock>;
const countPrismaPortfolioAccountDeletionBlockingDataMock =
  jest.fn() as jest.MockedFunction<CountPrismaPortfolioAccountDeletionBlockingDataMock>;
const deletePrismaPortfolioAccountMock =
  jest.fn() as jest.MockedFunction<DeletePrismaPortfolioAccountMock>;

jest.mock('@/lib/auth/profile-runtime', () => ({
  requireCurrentProfile: requireCurrentProfileMock,
}));

jest.mock('@/lib/portfolio/portfolio-account-repository', () => ({
  archivePrismaPortfolioAccount: archivePrismaPortfolioAccountMock,
  countPrismaPortfolioAccountDeletionBlockingData:
    countPrismaPortfolioAccountDeletionBlockingDataMock,
  countPrismaPortfolioAccountLinkedData:
    countPrismaPortfolioAccountLinkedDataMock,
  createPrismaPortfolioAccount: createPrismaPortfolioAccountMock,
  deletePrismaPortfolioAccount: deletePrismaPortfolioAccountMock,
  findPrismaArchivedPortfolioAccountByIdForProfile:
    findPrismaArchivedPortfolioAccountByIdForProfileMock,
  findPrismaPortfolioAccountByIdForProfile:
    findPrismaPortfolioAccountByIdForProfileMock,
  restorePrismaPortfolioAccount: restorePrismaPortfolioAccountMock,
  updatePrismaPortfolioAccount: updatePrismaPortfolioAccountMock,
}));

describe('portfolio account actions', () => {
  const initialFormState: PortfolioAccountFormState = {
    focusField: null,
    message: null,
    nameError: null,
    openedAtError: null,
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
    findPrismaArchivedPortfolioAccountByIdForProfileMock.mockReset();
    updatePrismaPortfolioAccountMock.mockReset();
    archivePrismaPortfolioAccountMock.mockReset();
    restorePrismaPortfolioAccountMock.mockReset();
    countPrismaPortfolioAccountDeletionBlockingDataMock.mockReset();
    countPrismaPortfolioAccountLinkedDataMock.mockReset();
    deletePrismaPortfolioAccountMock.mockReset();
    archivePrismaPortfolioAccountMock.mockResolvedValue(true);
    restorePrismaPortfolioAccountMock.mockResolvedValue(true);
    deletePrismaPortfolioAccountMock.mockResolvedValue(true);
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
    formData.set('openedAt', '2021-04-12');

    await expect(
      createPortfolioAccountAction(initialFormState, formData),
    ).resolves.toEqual({
      focusField: null,
      message: 'Le nom de l’établissement dépasse 120 caractères',
      nameError: null,
      openedAtError: null,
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
    formData.set('openedAt', '2021-04-12');

    await expect(
      createPortfolioAccountAction(initialFormState, formData),
    ).resolves.toEqual({
      focusField: null,
      message: 'Le type de compte est invalide',
      nameError: null,
      openedAtError: null,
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
    formData.set('openedAt', '2021-04-12');

    await expect(
      createPortfolioAccountAction(initialFormState, formData),
    ).resolves.toEqual({
      focusField: 'name',
      message: 'Le nom du compte est requis',
      nameError: 'Le nom du compte est requis',
      openedAtError: null,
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
    formData.set('openedAt', '2021-04-12');

    await expect(
      createPortfolioAccountAction(initialFormState, formData),
    ).resolves.toEqual({
      focusField: 'name',
      message: 'Le nom du compte dépasse 120 caractères',
      nameError: 'Le nom du compte dépasse 120 caractères',
      openedAtError: null,
      status: 'error',
    });
  });

  it('returns a schema validation error when the account opening date is missing on create', async () => {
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

    await expect(
      createPortfolioAccountAction(initialFormState, formData),
    ).resolves.toEqual({
      focusField: 'openedAt',
      message: "La date d'ouverture est requise",
      nameError: null,
      openedAtError: "La date d'ouverture est requise",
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
      openedAt: new Date('2021-04-12T00:00:00.000Z'),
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
    formData.set('openedAt', '2021-04-12');

    await expect(
      createPortfolioAccountAction(initialFormState, formData),
    ).resolves.toEqual({
      focusField: null,
      message: 'PEA ajouté : PEA principal.',
      nameError: null,
      openedAtError: null,
      status: 'success',
    });

    expect(createPrismaPortfolioAccountMock).toHaveBeenCalledWith({
      currency: 'EUR',
      institution: 'Boursobank',
      kind: PORTFOLIO_ACCOUNT_KINDS.pea,
      name: 'PEA principal',
      openedAt: new Date('2021-04-12T00:00:00.000Z'),
      profileId: 'profile-1',
    });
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
      openedAt: new Date('2021-04-12T00:00:00.000Z'),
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
      openedAt: new Date('2021-04-12T00:00:00.000Z'),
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
    formData.set('openedAt', '2021-04-12');

    await expect(
      updatePortfolioAccountAction(initialFormState, formData),
    ).resolves.toEqual({
      focusField: null,
      message: 'Compte mis à jour : PEA long terme.',
      nameError: null,
      openedAtError: null,
      status: 'success',
    });

    expect(updatePrismaPortfolioAccountMock).toHaveBeenCalledWith({
      accountId: 'account-1',
      institution: 'Fortuneo',
      kind: PORTFOLIO_ACCOUNT_KINDS.pea,
      name: 'PEA long terme',
      openedAt: new Date('2021-04-12T00:00:00.000Z'),
      profileId: 'profile-1',
    });
  });

  it('blocks changing the account kind once the account has linked data', async () => {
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
      openedAt: new Date('2021-04-12T00:00:00.000Z'),
      currency: 'EUR',
      isArchived: false,
      createdAt: new Date('2026-01-01T10:00:00.000Z'),
      updatedAt: new Date('2026-01-01T10:00:00.000Z'),
    });
    countPrismaPortfolioAccountLinkedDataMock.mockResolvedValue(1);

    const { updatePortfolioAccountAction } = await import('./actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('name', 'PEA long terme');
    formData.set('kind', PORTFOLIO_ACCOUNT_KINDS.brokerage);
    formData.set('openedAt', '2021-04-12');

    await expect(
      updatePortfolioAccountAction(initialFormState, formData),
    ).resolves.toEqual({
      focusField: null,
      message:
        'Le type du compte ne peut plus être modifié car des données y sont déjà enregistrées',
      nameError: null,
      openedAtError: null,
      status: 'error',
    });

    expect(updatePrismaPortfolioAccountMock).not.toHaveBeenCalled();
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
    formData.set('openedAt', '2021-04-12');

    await expect(
      updatePortfolioAccountAction(initialFormState, formData),
    ).resolves.toEqual({
      focusField: null,
      message: "Ce compte d'investissement est introuvable",
      nameError: null,
      openedAtError: null,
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
    formData.set('openedAt', '2021-04-12');

    await expect(
      updatePortfolioAccountAction(initialFormState, formData),
    ).resolves.toEqual({
      focusField: null,
      message: 'Le nom de l’établissement dépasse 120 caractères',
      nameError: null,
      openedAtError: null,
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
    formData.set('openedAt', '2021-04-12');

    await expect(
      updatePortfolioAccountAction(initialFormState, formData),
    ).resolves.toEqual({
      focusField: 'name',
      message: 'Le nom du compte est requis',
      nameError: 'Le nom du compte est requis',
      openedAtError: null,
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
    formData.set('openedAt', '2021-04-12');

    await expect(
      updatePortfolioAccountAction(initialFormState, formData),
    ).resolves.toEqual({
      focusField: null,
      message: 'Le compte ciblé est invalide',
      nameError: null,
      openedAtError: null,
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

  it('returns a success state after archiving an accessible account', async () => {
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
      openedAt: new Date('2021-04-12T00:00:00.000Z'),
      currency: 'EUR',
      isArchived: false,
      createdAt: new Date('2026-01-01T10:00:00.000Z'),
      updatedAt: new Date('2026-01-01T10:00:00.000Z'),
    });
    const { archivePortfolioAccountAction } = await import('./actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');

    await expect(
      archivePortfolioAccountAction(initialArchiveState, formData),
    ).resolves.toEqual({
      message: 'Compte archivé.',
      status: 'success',
    });

    expect(archivePrismaPortfolioAccountMock).toHaveBeenCalledWith({
      accountId: 'account-1',
      profileId: 'profile-1',
    });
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

  it('returns an error when the restore payload is invalid', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: {
        displayName: 'Owner',
        id: 'profile-1',
      },
      userId: 'user-1',
    });

    const { restorePortfolioAccountAction } = await import('./actions');
    const formData = new FormData();
    formData.set('accountId', '   ');

    await expect(
      restorePortfolioAccountAction(initialArchiveState, formData),
    ).resolves.toEqual({
      message: 'Le compte ciblé est invalide',
      status: 'error',
    });
  });

  it('returns a success state after restoring an archived account', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: {
        displayName: 'Owner',
        id: 'profile-1',
      },
      userId: 'user-1',
    });
    findPrismaArchivedPortfolioAccountByIdForProfileMock.mockResolvedValue({
      id: 'account-1',
      name: 'PEA principal',
      kind: PORTFOLIO_ACCOUNT_KINDS.pea,
      institution: 'Boursobank',
      openedAt: new Date('2021-04-12T00:00:00.000Z'),
      currency: 'EUR',
      isArchived: true,
      createdAt: new Date('2026-01-01T10:00:00.000Z'),
      updatedAt: new Date('2026-01-01T10:00:00.000Z'),
    });
    const { restorePortfolioAccountAction } = await import('./actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');

    await expect(
      restorePortfolioAccountAction(initialArchiveState, formData),
    ).resolves.toEqual({
      message: 'Compte restauré.',
      status: 'success',
    });

    expect(restorePrismaPortfolioAccountMock).toHaveBeenCalledWith({
      accountId: 'account-1',
      profileId: 'profile-1',
    });
  });

  it('returns an error when restoring an inaccessible archived account', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: {
        displayName: 'Owner',
        id: 'profile-1',
      },
      userId: 'user-1',
    });
    findPrismaArchivedPortfolioAccountByIdForProfileMock.mockResolvedValue(
      null,
    );

    const { restorePortfolioAccountAction } = await import('./actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');

    await expect(
      restorePortfolioAccountAction(initialArchiveState, formData),
    ).resolves.toEqual({
      message: "Ce compte d'investissement archivé est introuvable",
      status: 'error',
    });
  });

  it('returns an error when the delete payload is invalid', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: {
        displayName: 'Owner',
        id: 'profile-1',
      },
      userId: 'user-1',
    });

    const { deletePortfolioAccountAction } = await import('./actions');
    const formData = new FormData();
    formData.set('accountId', '   ');

    await expect(
      deletePortfolioAccountAction(initialArchiveState, formData),
    ).resolves.toEqual({
      message: 'Le compte ciblé est invalide',
      status: 'error',
    });
  });

  it('returns a success state after deleting an empty archived account', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: {
        displayName: 'Owner',
        id: 'profile-1',
      },
      userId: 'user-1',
    });
    findPrismaArchivedPortfolioAccountByIdForProfileMock.mockResolvedValue({
      id: 'account-1',
      name: 'Compte erreur',
      kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
      institution: null,
      openedAt: new Date('2021-04-12T00:00:00.000Z'),
      currency: 'EUR',
      isArchived: true,
      createdAt: new Date('2026-01-01T10:00:00.000Z'),
      updatedAt: new Date('2026-01-01T10:00:00.000Z'),
    });
    countPrismaPortfolioAccountDeletionBlockingDataMock.mockResolvedValue(0);

    const { deletePortfolioAccountAction } = await import('./actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('confirmationName', 'Compte erreur');

    await expect(
      deletePortfolioAccountAction(initialArchiveState, formData),
    ).resolves.toEqual({
      message: 'Compte supprimé définitivement.',
      status: 'success',
    });

    expect(
      countPrismaPortfolioAccountDeletionBlockingDataMock,
    ).toHaveBeenCalledWith('account-1', PORTFOLIO_ACCOUNT_KINDS.brokerage);
    expect(deletePrismaPortfolioAccountMock).toHaveBeenCalledWith({
      accountId: 'account-1',
      confirmationName: 'Compte erreur',
      profileId: 'profile-1',
    });
  });

  it('returns an error when deleting a non-archived or inaccessible account', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: {
        displayName: 'Owner',
        id: 'profile-1',
      },
      userId: 'user-1',
    });
    findPrismaArchivedPortfolioAccountByIdForProfileMock.mockResolvedValue(
      null,
    );

    const { deletePortfolioAccountAction } = await import('./actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('confirmationName', 'Compte erreur');

    await expect(
      deletePortfolioAccountAction(initialArchiveState, formData),
    ).resolves.toEqual({
      message: "Ce compte d'investissement archivé est introuvable",
      status: 'error',
    });

    expect(
      countPrismaPortfolioAccountDeletionBlockingDataMock,
    ).not.toHaveBeenCalled();
    expect(deletePrismaPortfolioAccountMock).not.toHaveBeenCalled();
  });

  it('returns an error when deleting an archived account with linked data', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: {
        displayName: 'Owner',
        id: 'profile-1',
      },
      userId: 'user-1',
    });
    findPrismaArchivedPortfolioAccountByIdForProfileMock.mockResolvedValue({
      id: 'account-1',
      name: 'PEA principal',
      kind: PORTFOLIO_ACCOUNT_KINDS.pea,
      institution: 'Boursobank',
      openedAt: new Date('2021-04-12T00:00:00.000Z'),
      currency: 'EUR',
      isArchived: true,
      createdAt: new Date('2026-01-01T10:00:00.000Z'),
      updatedAt: new Date('2026-01-01T10:00:00.000Z'),
    });
    countPrismaPortfolioAccountDeletionBlockingDataMock.mockResolvedValue(1);

    const { deletePortfolioAccountAction } = await import('./actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('confirmationName', 'PEA principal');

    await expect(
      deletePortfolioAccountAction(initialArchiveState, formData),
    ).resolves.toEqual({
      message: 'Ce compte contient déjà des données. Conservez-le archivé.',
      status: 'error',
    });

    expect(deletePrismaPortfolioAccountMock).not.toHaveBeenCalled();
  });

  it('returns an error when the delete confirmation name does not match', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: {
        displayName: 'Owner',
        id: 'profile-1',
      },
      userId: 'user-1',
    });
    findPrismaArchivedPortfolioAccountByIdForProfileMock.mockResolvedValue({
      id: 'account-1',
      name: 'PEA principal',
      kind: PORTFOLIO_ACCOUNT_KINDS.pea,
      institution: 'Boursobank',
      openedAt: new Date('2021-04-12T00:00:00.000Z'),
      currency: 'EUR',
      isArchived: true,
      createdAt: new Date('2026-01-01T10:00:00.000Z'),
      updatedAt: new Date('2026-01-01T10:00:00.000Z'),
    });

    const { deletePortfolioAccountAction } = await import('./actions');
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('confirmationName', 'Autre compte');

    await expect(
      deletePortfolioAccountAction(initialArchiveState, formData),
    ).resolves.toEqual({
      message: 'Le nom du compte ne correspond pas.',
      status: 'error',
    });

    expect(
      countPrismaPortfolioAccountDeletionBlockingDataMock,
    ).not.toHaveBeenCalled();
    expect(deletePrismaPortfolioAccountMock).not.toHaveBeenCalled();
  });
});
