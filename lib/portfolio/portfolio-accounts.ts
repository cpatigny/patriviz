/**
 * @fileoverview Pure portfolio-account service helpers for validation and
 * mutations.
 */

import {
  DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY,
  PORTFOLIO_ACCOUNT_KINDS,
} from '@/lib/constants/portfolio';
import type {
  PortfolioAccountKind,
  PortfolioAccountSummary,
} from '@/lib/types/portfolio';

export const CREATE_PORTFOLIO_ACCOUNT_ERRORS = {
  invalidKind: 'INVALID_KIND',
  missingName: 'MISSING_NAME',
} as const;

export const UPDATE_PORTFOLIO_ACCOUNT_ERRORS = {
  accountNotFound: 'ACCOUNT_NOT_FOUND',
  invalidKind: 'INVALID_KIND',
  missingName: 'MISSING_NAME',
} as const;

export const ARCHIVE_PORTFOLIO_ACCOUNT_ERRORS = {
  accountNotFound: 'ACCOUNT_NOT_FOUND',
} as const;

export const RESTORE_PORTFOLIO_ACCOUNT_ERRORS = {
  accountNotFound: 'ACCOUNT_NOT_FOUND',
} as const;

export type CreatePortfolioAccountErrorCode =
  (typeof CREATE_PORTFOLIO_ACCOUNT_ERRORS)[keyof typeof CREATE_PORTFOLIO_ACCOUNT_ERRORS];

export type UpdatePortfolioAccountErrorCode =
  (typeof UPDATE_PORTFOLIO_ACCOUNT_ERRORS)[keyof typeof UPDATE_PORTFOLIO_ACCOUNT_ERRORS];

export type ArchivePortfolioAccountErrorCode =
  (typeof ARCHIVE_PORTFOLIO_ACCOUNT_ERRORS)[keyof typeof ARCHIVE_PORTFOLIO_ACCOUNT_ERRORS];

export type RestorePortfolioAccountErrorCode =
  (typeof RESTORE_PORTFOLIO_ACCOUNT_ERRORS)[keyof typeof RESTORE_PORTFOLIO_ACCOUNT_ERRORS];

export type CreatePortfolioAccountInput = {
  institution?: string | null | undefined;
  kind?: string | null | undefined;
  name?: string | null | undefined;
  profileId: string;
};

export type UpdatePortfolioAccountInput = CreatePortfolioAccountInput & {
  accountId: string;
};

export type ArchivePortfolioAccountInput = {
  accountId: string;
  profileId: string;
};

export type RestorePortfolioAccountInput = ArchivePortfolioAccountInput;

export type PersistPortfolioAccountInput = {
  currency: string;
  institution: string | null;
  kind: PortfolioAccountKind;
  name: string;
  profileId: string;
};

export type UpdatePersistPortfolioAccountInput = Omit<
  PersistPortfolioAccountInput,
  'currency' | 'profileId'
> & {
  accountId: string;
};

export type PersistPortfolioAccount = (
  input: PersistPortfolioAccountInput,
) => Promise<PortfolioAccountSummary>;

export type UpdatePersistPortfolioAccount = (
  input: UpdatePersistPortfolioAccountInput,
) => Promise<PortfolioAccountSummary>;

export type ArchivePersistPortfolioAccount = (
  accountId: string,
) => Promise<void>;

export type RestorePersistPortfolioAccount = (
  accountId: string,
) => Promise<void>;

export type FindAccessiblePortfolioAccount = (
  profileId: string,
  accountId: string,
) => Promise<{ id: string } | null>;

export type FindRestorablePortfolioAccount = FindAccessiblePortfolioAccount;

export type CreatePortfolioAccountResult =
  | { account: PortfolioAccountSummary; ok: true }
  | { code: CreatePortfolioAccountErrorCode; ok: false };

export type UpdatePortfolioAccountResult =
  | { account: PortfolioAccountSummary; ok: true }
  | { code: UpdatePortfolioAccountErrorCode; ok: false };

export type ArchivePortfolioAccountResult =
  | { ok: true }
  | { code: ArchivePortfolioAccountErrorCode; ok: false };

export type RestorePortfolioAccountResult =
  | { ok: true }
  | { code: RestorePortfolioAccountErrorCode; ok: false };

/**
 * Creates a normalized portfolio account from raw form-like input.
 */
export async function createPortfolioAccount(
  persistPortfolioAccount: PersistPortfolioAccount,
  input: CreatePortfolioAccountInput,
): Promise<CreatePortfolioAccountResult> {
  const normalizedName = input.name?.trim() ?? '';

  if (!normalizedName) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_ACCOUNT_ERRORS.missingName,
    };
  }

  if (!isPortfolioAccountKind(input.kind)) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_ACCOUNT_ERRORS.invalidKind,
    };
  }

  const account = await persistPortfolioAccount({
    profileId: input.profileId,
    currency: DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY,
    institution: normalizeOptionalText(input.institution),
    kind: input.kind,
    name: normalizedName,
  });

  return {
    ok: true,
    account,
  };
}

/**
 * Updates one portfolio account owned by the current profile.
 */
export async function updatePortfolioAccount(
  findAccessiblePortfolioAccount: FindAccessiblePortfolioAccount,
  persistPortfolioAccount: UpdatePersistPortfolioAccount,
  input: UpdatePortfolioAccountInput,
): Promise<UpdatePortfolioAccountResult> {
  const normalizedName = input.name?.trim() ?? '';

  if (!normalizedName) {
    return {
      ok: false,
      code: UPDATE_PORTFOLIO_ACCOUNT_ERRORS.missingName,
    };
  }

  if (!isPortfolioAccountKind(input.kind)) {
    return {
      ok: false,
      code: UPDATE_PORTFOLIO_ACCOUNT_ERRORS.invalidKind,
    };
  }

  const accessibleAccount = await findAccessiblePortfolioAccount(
    input.profileId,
    input.accountId,
  );

  if (!accessibleAccount) {
    return {
      ok: false,
      code: UPDATE_PORTFOLIO_ACCOUNT_ERRORS.accountNotFound,
    };
  }

  const account = await persistPortfolioAccount({
    accountId: accessibleAccount.id,
    institution: normalizeOptionalText(input.institution),
    kind: input.kind,
    name: normalizedName,
  });

  return {
    ok: true,
    account,
  };
}

/**
 * Archives one portfolio account owned by the current profile.
 */
export async function archivePortfolioAccount(
  findAccessiblePortfolioAccount: FindAccessiblePortfolioAccount,
  persistPortfolioAccount: ArchivePersistPortfolioAccount,
  input: ArchivePortfolioAccountInput,
): Promise<ArchivePortfolioAccountResult> {
  const accessibleAccount = await findAccessiblePortfolioAccount(
    input.profileId,
    input.accountId,
  );

  if (!accessibleAccount) {
    return {
      ok: false,
      code: ARCHIVE_PORTFOLIO_ACCOUNT_ERRORS.accountNotFound,
    };
  }

  await persistPortfolioAccount(accessibleAccount.id);

  return { ok: true };
}

/**
 * Restores one archived portfolio account owned by the current profile.
 */
export async function restorePortfolioAccount(
  findRestorablePortfolioAccount: FindRestorablePortfolioAccount,
  persistPortfolioAccountRestore: RestorePersistPortfolioAccount,
  input: RestorePortfolioAccountInput,
): Promise<RestorePortfolioAccountResult> {
  const restorableAccount = await findRestorablePortfolioAccount(
    input.profileId,
    input.accountId,
  );

  if (!restorableAccount) {
    return {
      ok: false,
      code: RESTORE_PORTFOLIO_ACCOUNT_ERRORS.accountNotFound,
    };
  }

  await persistPortfolioAccountRestore(restorableAccount.id);

  return { ok: true };
}

/**
 * Narrows one raw string to a supported portfolio account kind.
 */
function isPortfolioAccountKind(
  value?: string | null,
): value is PortfolioAccountKind {
  return Object.values(PORTFOLIO_ACCOUNT_KINDS).includes(
    value as PortfolioAccountKind,
  );
}

/**
 * Returns one optional trimmed text field or `null` when it is empty.
 */
function normalizeOptionalText(value?: string | null) {
  const normalizedValue = value?.trim() ?? '';

  return normalizedValue ? normalizedValue : null;
}
