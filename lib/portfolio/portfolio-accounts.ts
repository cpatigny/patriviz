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
  PortfolioTermDepositInterestPaymentFrequency,
} from '@/lib/types/portfolio';
import {
  isDateOnlyOnOrBeforeToday,
  parseDateOnlyToUtcDate,
} from '@/lib/validation/date-only';
import { isSingleBalancePortfolioAccountKind } from './portfolio-account-behavior';

export const CREATE_PORTFOLIO_ACCOUNT_ERRORS = {
  futureOpenedAt: 'FUTURE_OPENED_AT',
  invalidOpenedAt: 'INVALID_OPENED_AT',
  invalidKind: 'INVALID_KIND',
  invalidTermDepositContract: 'INVALID_TERM_DEPOSIT_CONTRACT',
  missingName: 'MISSING_NAME',
} as const;

export const UPDATE_PORTFOLIO_ACCOUNT_ERRORS = {
  accountNotFound: 'ACCOUNT_NOT_FOUND',
  futureOpenedAt: 'FUTURE_OPENED_AT',
  invalidOpenedAt: 'INVALID_OPENED_AT',
  invalidKind: 'INVALID_KIND',
  invalidTermDepositContract: 'INVALID_TERM_DEPOSIT_CONTRACT',
  kindLocked: 'KIND_LOCKED',
  missingName: 'MISSING_NAME',
  openedAtAfterHistoricalData: 'OPENED_AT_AFTER_HISTORICAL_DATA',
} as const;

export const ARCHIVE_PORTFOLIO_ACCOUNT_ERRORS = {
  accountNotFound: 'ACCOUNT_NOT_FOUND',
} as const;

export const RESTORE_PORTFOLIO_ACCOUNT_ERRORS = {
  accountNotFound: 'ACCOUNT_NOT_FOUND',
} as const;

export const DELETE_PORTFOLIO_ACCOUNT_ERRORS = {
  accountNotFound: 'ACCOUNT_NOT_FOUND',
  confirmationMismatch: 'CONFIRMATION_MISMATCH',
  linkedDataExists: 'LINKED_DATA_EXISTS',
} as const;

export type CreatePortfolioAccountErrorCode =
  (typeof CREATE_PORTFOLIO_ACCOUNT_ERRORS)[keyof typeof CREATE_PORTFOLIO_ACCOUNT_ERRORS];

export type UpdatePortfolioAccountErrorCode =
  (typeof UPDATE_PORTFOLIO_ACCOUNT_ERRORS)[keyof typeof UPDATE_PORTFOLIO_ACCOUNT_ERRORS];

export type ArchivePortfolioAccountErrorCode =
  (typeof ARCHIVE_PORTFOLIO_ACCOUNT_ERRORS)[keyof typeof ARCHIVE_PORTFOLIO_ACCOUNT_ERRORS];

export type RestorePortfolioAccountErrorCode =
  (typeof RESTORE_PORTFOLIO_ACCOUNT_ERRORS)[keyof typeof RESTORE_PORTFOLIO_ACCOUNT_ERRORS];

export type DeletePortfolioAccountErrorCode =
  (typeof DELETE_PORTFOLIO_ACCOUNT_ERRORS)[keyof typeof DELETE_PORTFOLIO_ACCOUNT_ERRORS];

export type CreatePortfolioAccountInput = {
  institution?: string | null | undefined;
  kind?: string | null | undefined;
  name?: string | null | undefined;
  openedAt?: string | null | undefined;
  profileId: string;
  termDepositContract?: PortfolioTermDepositContractInput | undefined;
};

export type UpdatePortfolioAccountInput = CreatePortfolioAccountInput & {
  accountId: string;
};

export type ArchivePortfolioAccountInput = {
  accountId: string;
  profileId: string;
};

export type RestorePortfolioAccountInput = ArchivePortfolioAccountInput;

export type DeletePortfolioAccountInput = ArchivePortfolioAccountInput & {
  confirmationName: string;
};

export type PersistPortfolioAccountInput = {
  currency: string;
  institution: string | null;
  kind: PortfolioAccountKind;
  name: string;
  openedAt: Date;
  profileId: string;
  termDepositContract?: PersistPortfolioTermDepositContractInput | null;
};

export type UpdatePersistPortfolioAccountInput = Omit<
  PersistPortfolioAccountInput,
  'currency'
> & {
  accountId: string;
};

export type PersistPortfolioAccount = (
  input: PersistPortfolioAccountInput,
) => Promise<PortfolioAccountSummary>;

export type UpdatePersistPortfolioAccount = (
  input: UpdatePersistPortfolioAccountInput,
) => Promise<PortfolioAccountSummary | null>;

export type ArchivePersistPortfolioAccount = (
  input: ArchivePortfolioAccountInput,
) => Promise<boolean>;

export type RestorePersistPortfolioAccount = (
  input: RestorePortfolioAccountInput,
) => Promise<boolean>;

export type DeletePersistPortfolioAccount = (
  input: DeletePortfolioAccountInput,
) => Promise<boolean>;

export type FindAccessiblePortfolioAccount = (
  profileId: string,
  accountId: string,
) => Promise<{ id: string; kind: PortfolioAccountKind } | null>;

export type FindRestorablePortfolioAccount = (
  profileId: string,
  accountId: string,
) => Promise<{ id: string } | null>;

export type FindDeletablePortfolioAccount = (
  profileId: string,
  accountId: string,
) => Promise<{ id: string; kind: PortfolioAccountKind; name: string } | null>;

export type CountPortfolioAccountLinkedData = (
  accountId: string,
) => Promise<number>;

export type FindEarliestPortfolioAccountHistoricalDataDate = (
  accountId: string,
) => Promise<Date | null>;

export type CountPortfolioAccountDeletionBlockingData = (
  accountId: string,
  accountKind: PortfolioAccountKind,
) => Promise<number>;

export type CreatePortfolioAccountResult =
  | { account: PortfolioAccountSummary; ok: true }
  | { code: CreatePortfolioAccountErrorCode; ok: false };

export type UpdatePortfolioAccountResult =
  | { account: PortfolioAccountSummary; ok: true }
  | { code: UpdatePortfolioAccountErrorCode; ok: false };

type ValidatedPortfolioAccountFields = {
  institution: string | null;
  kind: PortfolioAccountKind;
  name: string;
  openedAt: Date;
  termDepositContract: PersistPortfolioTermDepositContractInput | null;
};

export type PortfolioTermDepositContractInput = {
  annualGrossRateBps: number;
  earlyWithdrawalTerms?: string | null | undefined;
  interestPaymentDetails?: string | null | undefined;
  interestPaymentFrequency: PortfolioTermDepositInterestPaymentFrequency;
  maturityDate: string | null | undefined;
  principalAmount: string | null | undefined;
};

export type PersistPortfolioTermDepositContractInput = {
  annualGrossRateBps: number;
  earlyWithdrawalTerms: string | null;
  interestPaymentDetails: string | null;
  interestPaymentFrequency: PortfolioTermDepositInterestPaymentFrequency;
  maturityDate: Date;
  principalAmount: string;
};

/**
 * Expected persistence-level account failures that can happen after the
 * service-level validation pass, usually because another mutation committed
 * while this write was waiting for a database lock.
 */
export class PortfolioAccountPersistenceError extends Error {
  code: UpdatePortfolioAccountErrorCode;

  constructor(code: UpdatePortfolioAccountErrorCode) {
    super(code);
    this.name = 'PortfolioAccountPersistenceError';
    this.code = code;
  }
}

export type ArchivePortfolioAccountResult =
  | { ok: true }
  | { code: ArchivePortfolioAccountErrorCode; ok: false };

export type RestorePortfolioAccountResult =
  | { ok: true }
  | { code: RestorePortfolioAccountErrorCode; ok: false };

export type DeletePortfolioAccountResult =
  | { ok: true }
  | { code: DeletePortfolioAccountErrorCode; ok: false };

/**
 * Creates a normalized portfolio account from raw form-like input.
 */
export async function createPortfolioAccount(
  persistPortfolioAccount: PersistPortfolioAccount,
  input: CreatePortfolioAccountInput,
): Promise<CreatePortfolioAccountResult> {
  const normalizedName = input.name?.trim() ?? '';
  const openedAt = normalizeOptionalDateOnly(input.openedAt);
  const openedAtError = getCreatePortfolioAccountOpenedAtError(
    input.openedAt,
    openedAt,
  );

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

  if (openedAtError || !openedAt) {
    return {
      ok: false,
      code: openedAtError ?? CREATE_PORTFOLIO_ACCOUNT_ERRORS.invalidOpenedAt,
    };
  }

  const termDepositContract = normalizeTermDepositContractInput(input);

  if (termDepositContract === undefined) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_ACCOUNT_ERRORS.invalidTermDepositContract,
    };
  }

  const account = await persistPortfolioAccount({
    profileId: input.profileId,
    currency: DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY,
    institution: normalizeOptionalText(input.institution),
    kind: input.kind,
    name: normalizedName,
    openedAt,
    termDepositContract,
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
  countLinkedData: CountPortfolioAccountLinkedData,
  findEarliestHistoricalDataDate: FindEarliestPortfolioAccountHistoricalDataDate,
  persistPortfolioAccount: UpdatePersistPortfolioAccount,
  input: UpdatePortfolioAccountInput,
): Promise<UpdatePortfolioAccountResult> {
  const validatedFields = getValidatedUpdatePortfolioAccountFields(input);

  if (!validatedFields.ok) {
    return validatedFields;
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

  if (
    accessibleAccount.kind !== validatedFields.data.kind &&
    (await countLinkedData(accessibleAccount.id)) > 0
  ) {
    return {
      ok: false,
      code: UPDATE_PORTFOLIO_ACCOUNT_ERRORS.kindLocked,
    };
  }

  const earliestHistoricalDataDate = await findEarliestHistoricalDataDate(
    accessibleAccount.id,
  );

  if (
    earliestHistoricalDataDate &&
    validatedFields.data.openedAt > earliestHistoricalDataDate
  ) {
    return {
      ok: false,
      code: UPDATE_PORTFOLIO_ACCOUNT_ERRORS.openedAtAfterHistoricalData,
    };
  }

  let account: PortfolioAccountSummary | null = null;

  try {
    account = await persistPortfolioAccount({
      accountId: accessibleAccount.id,
      profileId: input.profileId,
      ...validatedFields.data,
    });
  } catch (error) {
    if (error instanceof PortfolioAccountPersistenceError) {
      return {
        ok: false,
        code: error.code,
      };
    }

    throw error;
  }

  if (!account) {
    return {
      ok: false,
      code: UPDATE_PORTFOLIO_ACCOUNT_ERRORS.accountNotFound,
    };
  }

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

  const archived = await persistPortfolioAccount({
    accountId: accessibleAccount.id,
    profileId: input.profileId,
  });

  if (!archived) {
    return {
      ok: false,
      code: ARCHIVE_PORTFOLIO_ACCOUNT_ERRORS.accountNotFound,
    };
  }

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

  const restored = await persistPortfolioAccountRestore({
    accountId: restorableAccount.id,
    profileId: input.profileId,
  });

  if (!restored) {
    return {
      ok: false,
      code: RESTORE_PORTFOLIO_ACCOUNT_ERRORS.accountNotFound,
    };
  }

  return { ok: true };
}

/**
 * Permanently deletes one archived portfolio account only when it has no
 * user-managed positions, transactions, or valuation snapshots attached.
 * Single-balance bank accounts may still contain their required internal
 * balance line, which is deleted with the account.
 *
 * @param findDeletablePortfolioAccount Ownership-aware lookup restricted to
 * archived accounts.
 * @param countLinkedData Counts persisted rows that make deletion unsafe.
 * @param persistPortfolioAccountDelete Repository deletion function that
 * rechecks ownership, archive state, and emptiness transactionally.
 * @param input Current profile and candidate account identifiers.
 * @returns A deletion result or a stable policy error code.
 */
export async function deletePortfolioAccount(
  findDeletablePortfolioAccount: FindDeletablePortfolioAccount,
  countDeletionBlockingData: CountPortfolioAccountDeletionBlockingData,
  persistPortfolioAccountDelete: DeletePersistPortfolioAccount,
  input: DeletePortfolioAccountInput,
): Promise<DeletePortfolioAccountResult> {
  const deletableAccount = await findDeletablePortfolioAccount(
    input.profileId,
    input.accountId,
  );

  if (!deletableAccount) {
    return {
      ok: false,
      code: DELETE_PORTFOLIO_ACCOUNT_ERRORS.accountNotFound,
    };
  }

  if (!confirmationNamesMatch(input.confirmationName, deletableAccount.name)) {
    return {
      ok: false,
      code: DELETE_PORTFOLIO_ACCOUNT_ERRORS.confirmationMismatch,
    };
  }

  const linkedDataCount = await countDeletionBlockingData(
    deletableAccount.id,
    deletableAccount.kind,
  );

  if (linkedDataCount > 0) {
    return {
      ok: false,
      code: DELETE_PORTFOLIO_ACCOUNT_ERRORS.linkedDataExists,
    };
  }

  const deleted = await persistPortfolioAccountDelete({
    accountId: deletableAccount.id,
    confirmationName: input.confirmationName,
    profileId: input.profileId,
  });

  if (!deleted) {
    return {
      ok: false,
      code: DELETE_PORTFOLIO_ACCOUNT_ERRORS.linkedDataExists,
    };
  }

  return { ok: true };
}

/**
 * Counts position rows that should block account deletion. The required
 * balance line of a single-balance bank account is not user-managed and can be
 * deleted together with the account.
 *
 * @param accountKind Account wrapper policy.
 * @param positionsCount Number of persisted position shells on the account.
 * @returns Count of position rows that should block account deletion.
 */
export function countDeletableAccountBlockingPositions(
  accountKind: PortfolioAccountKind,
  positionsCount: number,
) {
  if (!isSingleBalancePortfolioAccountKind(accountKind)) {
    return positionsCount;
  }

  return Math.max(positionsCount - 1, 0);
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

/**
 * Returns one optional date-only field as a UTC midnight date, `null` when
 * empty, or `undefined` when malformed.
 */
function normalizeOptionalDateOnly(value?: string | null) {
  const normalizedValue = value?.trim() ?? '';

  if (!normalizedValue) {
    return null;
  }

  return parseDateOnlyToUtcDate(normalizedValue) ?? undefined;
}

function getCreatePortfolioAccountOpenedAtError(
  value: string | null | undefined,
  openedAt: Date | null | undefined,
): CreatePortfolioAccountErrorCode | null {
  if (!openedAt) {
    return CREATE_PORTFOLIO_ACCOUNT_ERRORS.invalidOpenedAt;
  }

  return isDateOnlyOnOrBeforeToday(value ?? '')
    ? null
    : CREATE_PORTFOLIO_ACCOUNT_ERRORS.futureOpenedAt;
}

function getUpdatePortfolioAccountOpenedAtError(
  value: string | null | undefined,
  openedAt: Date | null | undefined,
): UpdatePortfolioAccountErrorCode | null {
  if (!openedAt) {
    return UPDATE_PORTFOLIO_ACCOUNT_ERRORS.invalidOpenedAt;
  }

  return isDateOnlyOnOrBeforeToday(value ?? '')
    ? null
    : UPDATE_PORTFOLIO_ACCOUNT_ERRORS.futureOpenedAt;
}

function normalizeTermDepositContractInput(
  input: CreatePortfolioAccountInput | UpdatePortfolioAccountInput,
): PersistPortfolioTermDepositContractInput | null | undefined {
  if (input.kind !== PORTFOLIO_ACCOUNT_KINDS.termDeposit) {
    return null;
  }

  const rawContract = input.termDepositContract;

  if (!rawContract) {
    return undefined;
  }

  const maturityDate = normalizeOptionalDateOnly(rawContract.maturityDate);
  const openedAt = normalizeOptionalDateOnly(input.openedAt);
  const principalAmount = rawContract.principalAmount?.trim() ?? '';

  if (
    !principalAmount ||
    !maturityDate ||
    !openedAt ||
    maturityDate <= openedAt ||
    rawContract.annualGrossRateBps <= 0
  ) {
    return undefined;
  }

  return {
    annualGrossRateBps: rawContract.annualGrossRateBps,
    earlyWithdrawalTerms: normalizeOptionalText(
      rawContract.earlyWithdrawalTerms,
    ),
    interestPaymentDetails: normalizeOptionalText(
      rawContract.interestPaymentDetails,
    ),
    interestPaymentFrequency: rawContract.interestPaymentFrequency,
    maturityDate,
    principalAmount,
  };
}

function getValidatedUpdatePortfolioAccountFields(
  input: UpdatePortfolioAccountInput,
):
  | { data: ValidatedPortfolioAccountFields; ok: true }
  | { code: UpdatePortfolioAccountErrorCode; ok: false } {
  const normalizedName = input.name?.trim() ?? '';
  const openedAt = normalizeOptionalDateOnly(input.openedAt);
  const openedAtError = getUpdatePortfolioAccountOpenedAtError(
    input.openedAt,
    openedAt,
  );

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

  if (openedAtError || !openedAt) {
    return {
      ok: false,
      code: openedAtError ?? UPDATE_PORTFOLIO_ACCOUNT_ERRORS.invalidOpenedAt,
    };
  }

  const termDepositContract = normalizeTermDepositContractInput(input);

  if (termDepositContract === undefined) {
    return {
      ok: false,
      code: UPDATE_PORTFOLIO_ACCOUNT_ERRORS.invalidTermDepositContract,
    };
  }

  return {
    ok: true,
    data: {
      institution: normalizeOptionalText(input.institution),
      kind: input.kind,
      name: normalizedName,
      openedAt,
      termDepositContract,
    },
  };
}

/**
 * Compares account names for destructive confirmations without requiring the
 * user to match letter casing.
 */
function confirmationNamesMatch(candidateName: string, accountName: string) {
  return (
    candidateName.trim().toLocaleLowerCase('fr-FR') ===
    accountName.trim().toLocaleLowerCase('fr-FR')
  );
}
