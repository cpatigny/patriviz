/**
 * @fileoverview Pure portfolio-position service helpers for validation and
 * mutations.
 */

import { PORTFOLIO_POSITION_ASSET_TYPES } from '@/lib/constants/portfolio';
import {
  canCreateManualPortfolioPosition,
  isSingleBalancePortfolioAccountKind,
} from '@/lib/portfolio/portfolio-account-behavior';
import { isPortfolioPositionAssetTypeAllowedForAccountKind } from '@/lib/portfolio/portfolio-position-capabilities';
import { getRequiredPortfolioPositionMetadataFields } from '@/lib/portfolio/position-type-metadata';
import type {
  PortfolioAccountKind,
  PortfolioPositionAssetType,
  PortfolioPositionSummary,
} from '@/lib/types/portfolio';
import { parseDateOnlyToUtcDate } from '@/lib/validation/date-only';

export const CREATE_PORTFOLIO_POSITION_ERRORS = {
  accountNotFound: 'ACCOUNT_NOT_FOUND',
  assetTypeNotAllowedForAccount: 'ASSET_TYPE_NOT_ALLOWED_FOR_ACCOUNT',
  duplicateIsin: 'DUPLICATE_ISIN',
  invalidAssetType: 'INVALID_ASSET_TYPE',
  invalidMetadata: 'INVALID_METADATA',
  missingLabel: 'MISSING_LABEL',
  singleBalancePositionAlreadyExists: 'SINGLE_BALANCE_POSITION_ALREADY_EXISTS',
} as const;

export const UPDATE_PORTFOLIO_POSITION_ERRORS = {
  assetTypeLocked: 'ASSET_TYPE_LOCKED',
  assetTypeNotAllowedForAccount: 'ASSET_TYPE_NOT_ALLOWED_FOR_ACCOUNT',
  duplicateIsin: 'DUPLICATE_ISIN',
  invalidAssetType: 'INVALID_ASSET_TYPE',
  invalidMetadata: 'INVALID_METADATA',
  missingLabel: 'MISSING_LABEL',
  positionNotFound: 'POSITION_NOT_FOUND',
} as const;

export const DELETE_PORTFOLIO_POSITION_ERRORS = {
  linkedHistoryExists: 'LINKED_HISTORY_EXISTS',
  positionNotFound: 'POSITION_NOT_FOUND',
  singleBalancePositionLocked: 'SINGLE_BALANCE_POSITION_LOCKED',
} as const;

export const ARCHIVE_PORTFOLIO_POSITION_ERRORS = {
  positionNotFound: 'POSITION_NOT_FOUND',
  singleBalancePositionLocked: 'SINGLE_BALANCE_POSITION_LOCKED',
} as const;

export type CreatePortfolioPositionErrorCode =
  (typeof CREATE_PORTFOLIO_POSITION_ERRORS)[keyof typeof CREATE_PORTFOLIO_POSITION_ERRORS];

export type UpdatePortfolioPositionErrorCode =
  (typeof UPDATE_PORTFOLIO_POSITION_ERRORS)[keyof typeof UPDATE_PORTFOLIO_POSITION_ERRORS];

export type PortfolioPositionPersistenceErrorCode =
  | CreatePortfolioPositionErrorCode
  | UpdatePortfolioPositionErrorCode;

export type DeletePortfolioPositionErrorCode =
  (typeof DELETE_PORTFOLIO_POSITION_ERRORS)[keyof typeof DELETE_PORTFOLIO_POSITION_ERRORS];

export type ArchivePortfolioPositionErrorCode =
  (typeof ARCHIVE_PORTFOLIO_POSITION_ERRORS)[keyof typeof ARCHIVE_PORTFOLIO_POSITION_ERRORS];

export type CreatePortfolioPositionInput = {
  accountId: string;
  assetType?: string | null | undefined;
  bondCouponRate?: string | null | undefined;
  bondIssuer?: string | null | undefined;
  bondMaturityDate?: string | null | undefined;
  bondNominalValue?: string | null | undefined;
  cryptoCustody?: string | null | undefined;
  cryptoNetwork?: string | null | undefined;
  fundProvider?: string | null | undefined;
  fundShareClass?: string | null | undefined;
  isin?: string | null | undefined;
  label?: string | null | undefined;
  profileId: string;
  scpiSharePrice?: string | null | undefined;
  scpiWithdrawalPrice?: string | null | undefined;
  symbol?: string | null | undefined;
};

export type UpdatePortfolioPositionInput = CreatePortfolioPositionInput & {
  positionId: string;
};

export type DeletePortfolioPositionInput = {
  accountId: string;
  positionId: string;
  profileId: string;
};

export type ArchivePortfolioPositionInput = DeletePortfolioPositionInput;

export type PersistPortfolioPositionInput = {
  assetType: PortfolioPositionAssetType;
  bondCouponRate?: string | null;
  bondIssuer?: string | null;
  bondMaturityDate?: Date | null;
  bondNominalValue?: string | null;
  cryptoCustody?: string | null;
  cryptoNetwork?: string | null;
  fundProvider?: string | null;
  fundShareClass?: string | null;
  isin: string | null;
  label: string;
  portfolioAccountId: string;
  profileId: string;
  scpiSharePrice?: string | null;
  scpiWithdrawalPrice?: string | null;
  symbol: string | null;
};

export type UpdatePersistPortfolioPositionInput =
  PersistPortfolioPositionInput & {
    profileId: string;
    positionId: string;
  };

export type PersistPortfolioPositionMutationScope = {
  accountId: string;
  positionId: string;
  profileId: string;
};

export type PersistPortfolioPosition = (
  input: PersistPortfolioPositionInput,
) => Promise<PortfolioPositionSummary | null>;

export type UpdatePersistPortfolioPosition = (
  input: UpdatePersistPortfolioPositionInput,
) => Promise<PortfolioPositionSummary | null>;

export type DeletePersistPortfolioPosition = (
  input: PersistPortfolioPositionMutationScope,
) => Promise<boolean>;

export type ArchivePersistPortfolioPosition = (
  input: PersistPortfolioPositionMutationScope,
) => Promise<PortfolioPositionSummary | null>;

export type FindAccessiblePortfolioAccount = (
  profileId: string,
  accountId: string,
) => Promise<{ id: string; kind: PortfolioAccountKind } | null>;

export type FindAccessiblePortfolioPosition = (
  profileId: string,
  accountId: string,
  positionId: string,
) => Promise<{
  accountKind: PortfolioAccountKind;
  assetType: PortfolioPositionAssetType;
  id: string;
  portfolioAccountId: string;
} | null>;

export type CountLinkedPortfolioTransactions = (
  positionId: string,
) => Promise<number>;

export type CountLinkedPortfolioValuationSnapshots = (
  positionId: string,
) => Promise<number>;

export type CreatePortfolioPositionResult =
  | { ok: true; position: PortfolioPositionSummary }
  | { code: CreatePortfolioPositionErrorCode; ok: false };

export type UpdatePortfolioPositionResult =
  | { ok: true; position: PortfolioPositionSummary }
  | { code: UpdatePortfolioPositionErrorCode; ok: false };

/**
 * Expected persistence-level position failures that can happen after the
 * service validation pass, usually because linked history was added while this
 * write was waiting for a database lock.
 */
export class PortfolioPositionPersistenceError extends Error {
  code: PortfolioPositionPersistenceErrorCode;

  constructor(code: PortfolioPositionPersistenceErrorCode) {
    super(code);
    this.name = 'PortfolioPositionPersistenceError';
    this.code = code;
  }
}

export type DeletePortfolioPositionResult =
  | { ok: true }
  | { code: DeletePortfolioPositionErrorCode; ok: false };

export type ArchivePortfolioPositionResult =
  | { ok: true; position: PortfolioPositionSummary }
  | { code: ArchivePortfolioPositionErrorCode; ok: false };

/**
 * Creates one normalized position shell for a profile-owned investment
 * account.
 */
export async function createPortfolioPosition(
  findAccessiblePortfolioAccount: FindAccessiblePortfolioAccount,
  persistPortfolioPosition: PersistPortfolioPosition,
  input: CreatePortfolioPositionInput,
): Promise<CreatePortfolioPositionResult> {
  const validatedInput = validateBasicPortfolioPositionInput(input);

  if (!validatedInput.ok) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_POSITION_ERRORS[validatedInput.code],
    };
  }

  const accessibleAccount = await findAccessiblePortfolioAccount(
    input.profileId,
    input.accountId,
  );

  if (!accessibleAccount) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_POSITION_ERRORS.accountNotFound,
    };
  }

  if (
    !isPortfolioPositionAssetTypeAllowedForAccountKind(
      accessibleAccount.kind,
      validatedInput.assetType,
    )
  ) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_POSITION_ERRORS.assetTypeNotAllowedForAccount,
    };
  }

  if (!canCreateManualPortfolioPosition(accessibleAccount.kind)) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_POSITION_ERRORS.singleBalancePositionAlreadyExists,
    };
  }

  if (
    !hasRequiredPositionMetadata(
      accessibleAccount.kind,
      validatedInput.assetType,
      input,
    )
  ) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_POSITION_ERRORS.invalidMetadata,
    };
  }

  let position: PortfolioPositionSummary | null = null;

  try {
    position = await persistPortfolioPosition({
      portfolioAccountId: accessibleAccount.id,
      profileId: input.profileId,
      assetType: validatedInput.assetType,
      ...normalizePositionMetadata(input),
      isin: normalizeOptionalIsin(input.isin),
      label: validatedInput.normalizedLabel,
      symbol: normalizeOptionalText(input.symbol),
    });
  } catch (error) {
    if (
      error instanceof PortfolioPositionPersistenceError &&
      isCreatePortfolioPositionErrorCode(error.code)
    ) {
      return {
        ok: false,
        code: error.code,
      };
    }

    throw error;
  }

  if (!position) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_POSITION_ERRORS.accountNotFound,
    };
  }

  return {
    ok: true,
    position,
  };
}

/**
 * Updates one existing position shell that belongs to the current profile.
 */
export async function updatePortfolioPosition(
  findAccessiblePortfolioPosition: FindAccessiblePortfolioPosition,
  countLinkedPortfolioTransactions: CountLinkedPortfolioTransactions,
  countLinkedPortfolioValuationSnapshots: CountLinkedPortfolioValuationSnapshots,
  persistPortfolioPosition: UpdatePersistPortfolioPosition,
  input: UpdatePortfolioPositionInput,
): Promise<UpdatePortfolioPositionResult> {
  const validatedInput = validateBasicPortfolioPositionInput(input);

  if (!validatedInput.ok) {
    return {
      ok: false,
      code: UPDATE_PORTFOLIO_POSITION_ERRORS[validatedInput.code],
    };
  }

  const accessiblePosition = await findAccessiblePortfolioPosition(
    input.profileId,
    input.accountId,
    input.positionId,
  );

  if (!accessiblePosition) {
    return {
      ok: false,
      code: UPDATE_PORTFOLIO_POSITION_ERRORS.positionNotFound,
    };
  }

  if (
    !isPortfolioPositionAssetTypeAllowedForAccountKind(
      accessiblePosition.accountKind,
      validatedInput.assetType,
    )
  ) {
    return {
      ok: false,
      code: UPDATE_PORTFOLIO_POSITION_ERRORS.assetTypeNotAllowedForAccount,
    };
  }

  if (
    !hasRequiredPositionMetadata(
      accessiblePosition.accountKind,
      validatedInput.assetType,
      input,
    )
  ) {
    return {
      ok: false,
      code: UPDATE_PORTFOLIO_POSITION_ERRORS.invalidMetadata,
    };
  }

  if (
    await isChangingLockedPositionAssetType(
      accessiblePosition,
      validatedInput.assetType,
      countLinkedPortfolioTransactions,
      countLinkedPortfolioValuationSnapshots,
    )
  ) {
    return {
      ok: false,
      code: UPDATE_PORTFOLIO_POSITION_ERRORS.assetTypeLocked,
    };
  }

  let position: PortfolioPositionSummary | null = null;

  try {
    position = await persistPortfolioPosition({
      profileId: input.profileId,
      positionId: accessiblePosition.id,
      portfolioAccountId: accessiblePosition.portfolioAccountId,
      assetType: validatedInput.assetType,
      ...normalizePositionMetadata(input),
      isin: normalizeOptionalIsin(input.isin),
      label: validatedInput.normalizedLabel,
      symbol: normalizeOptionalText(input.symbol),
    });
  } catch (error) {
    if (
      error instanceof PortfolioPositionPersistenceError &&
      isUpdatePortfolioPositionErrorCode(error.code)
    ) {
      return {
        ok: false,
        code: error.code,
      };
    }

    throw error;
  }

  if (!position) {
    return {
      ok: false,
      code: UPDATE_PORTFOLIO_POSITION_ERRORS.positionNotFound,
    };
  }

  return {
    ok: true,
    position,
  };
}

function isCreatePortfolioPositionErrorCode(
  code: PortfolioPositionPersistenceErrorCode,
): code is CreatePortfolioPositionErrorCode {
  return Object.values(CREATE_PORTFOLIO_POSITION_ERRORS).includes(
    code as CreatePortfolioPositionErrorCode,
  );
}

function isUpdatePortfolioPositionErrorCode(
  code: PortfolioPositionPersistenceErrorCode,
): code is UpdatePortfolioPositionErrorCode {
  return Object.values(UPDATE_PORTFOLIO_POSITION_ERRORS).includes(
    code as UpdatePortfolioPositionErrorCode,
  );
}

async function isChangingLockedPositionAssetType(
  position: NonNullable<Awaited<ReturnType<FindAccessiblePortfolioPosition>>>,
  nextAssetType: PortfolioPositionAssetType,
  countLinkedPortfolioTransactions: CountLinkedPortfolioTransactions,
  countLinkedPortfolioValuationSnapshots: CountLinkedPortfolioValuationSnapshots,
) {
  if (position.assetType === nextAssetType) {
    return false;
  }

  return (
    (await countLinkedPortfolioTransactions(position.id)) > 0 ||
    (await countLinkedPortfolioValuationSnapshots(position.id)) > 0
  );
}

/**
 * Deletes one existing manual position that belongs to the current profile.
 */
export async function deletePortfolioPosition(
  findAccessiblePortfolioPosition: FindAccessiblePortfolioPosition,
  countLinkedPortfolioTransactions: CountLinkedPortfolioTransactions,
  countLinkedPortfolioValuationSnapshots: CountLinkedPortfolioValuationSnapshots,
  deletePersistPortfolioPosition: DeletePersistPortfolioPosition,
  input: DeletePortfolioPositionInput,
): Promise<DeletePortfolioPositionResult> {
  const accessiblePosition = await findAccessiblePortfolioPosition(
    input.profileId,
    input.accountId,
    input.positionId,
  );

  if (!accessiblePosition) {
    return {
      ok: false,
      code: DELETE_PORTFOLIO_POSITION_ERRORS.positionNotFound,
    };
  }

  if (isSingleBalancePortfolioAccountKind(accessiblePosition.accountKind)) {
    return {
      ok: false,
      code: DELETE_PORTFOLIO_POSITION_ERRORS.singleBalancePositionLocked,
    };
  }

  if (
    (await countLinkedPortfolioTransactions(accessiblePosition.id)) > 0 ||
    (await countLinkedPortfolioValuationSnapshots(accessiblePosition.id)) > 0
  ) {
    return {
      ok: false,
      code: DELETE_PORTFOLIO_POSITION_ERRORS.linkedHistoryExists,
    };
  }

  const deleted = await deletePersistPortfolioPosition({
    accountId: input.accountId,
    positionId: accessiblePosition.id,
    profileId: input.profileId,
  });

  if (!deleted) {
    return {
      ok: false,
      code: DELETE_PORTFOLIO_POSITION_ERRORS.positionNotFound,
    };
  }

  return { ok: true };
}

/**
 * Archives one existing position that belongs to the current profile while
 * preserving its transactions and valuation snapshots.
 */
export async function archivePortfolioPosition(
  findAccessiblePortfolioPosition: FindAccessiblePortfolioPosition,
  archivePersistPortfolioPosition: ArchivePersistPortfolioPosition,
  input: ArchivePortfolioPositionInput,
): Promise<ArchivePortfolioPositionResult> {
  const accessiblePosition = await findAccessiblePortfolioPosition(
    input.profileId,
    input.accountId,
    input.positionId,
  );

  if (!accessiblePosition) {
    return {
      ok: false,
      code: ARCHIVE_PORTFOLIO_POSITION_ERRORS.positionNotFound,
    };
  }

  if (isSingleBalancePortfolioAccountKind(accessiblePosition.accountKind)) {
    return {
      ok: false,
      code: ARCHIVE_PORTFOLIO_POSITION_ERRORS.singleBalancePositionLocked,
    };
  }

  const position = await archivePersistPortfolioPosition({
    accountId: input.accountId,
    positionId: accessiblePosition.id,
    profileId: input.profileId,
  });

  if (!position) {
    return {
      ok: false,
      code: ARCHIVE_PORTFOLIO_POSITION_ERRORS.positionNotFound,
    };
  }

  return { ok: true, position };
}

/**
 * Restores one archived position that belongs to the current profile.
 */
export async function restorePortfolioPosition(
  findAccessiblePortfolioPosition: FindAccessiblePortfolioPosition,
  restorePersistPortfolioPosition: ArchivePersistPortfolioPosition,
  input: ArchivePortfolioPositionInput,
): Promise<ArchivePortfolioPositionResult> {
  const accessiblePosition = await findAccessiblePortfolioPosition(
    input.profileId,
    input.accountId,
    input.positionId,
  );

  if (!accessiblePosition) {
    return {
      ok: false,
      code: ARCHIVE_PORTFOLIO_POSITION_ERRORS.positionNotFound,
    };
  }

  const position = await restorePersistPortfolioPosition({
    accountId: input.accountId,
    positionId: accessiblePosition.id,
    profileId: input.profileId,
  });

  if (!position) {
    return {
      ok: false,
      code: ARCHIVE_PORTFOLIO_POSITION_ERRORS.positionNotFound,
    };
  }

  return { ok: true, position };
}

/**
 * Narrows one raw string to a supported portfolio position asset type.
 */
function isPortfolioPositionAssetType(
  value?: string | null,
): value is PortfolioPositionAssetType {
  return Object.values(PORTFOLIO_POSITION_ASSET_TYPES).includes(
    value as PortfolioPositionAssetType,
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
 * Returns one optional ISIN normalized to uppercase or `null` when it is
 * empty.
 */
function normalizeOptionalIsin(value?: string | null) {
  const normalizedValue = value?.trim().toUpperCase() ?? '';

  return normalizedValue ? normalizedValue : null;
}

function normalizePositionMetadata(input: CreatePortfolioPositionInput) {
  return {
    bondCouponRate: normalizeOptionalText(input.bondCouponRate),
    bondIssuer: normalizeOptionalText(input.bondIssuer),
    bondMaturityDate: normalizeOptionalDate(input.bondMaturityDate),
    bondNominalValue: normalizeOptionalText(input.bondNominalValue),
    cryptoCustody: normalizeOptionalText(input.cryptoCustody),
    cryptoNetwork: normalizeOptionalText(input.cryptoNetwork),
    fundProvider: normalizeOptionalText(input.fundProvider),
    fundShareClass: normalizeOptionalText(input.fundShareClass),
    scpiSharePrice: normalizeOptionalText(input.scpiSharePrice),
    scpiWithdrawalPrice: normalizeOptionalText(input.scpiWithdrawalPrice),
  };
}

function hasRequiredPositionMetadata(
  accountKind: PortfolioAccountKind,
  assetType: PortfolioPositionAssetType,
  input: CreatePortfolioPositionInput,
) {
  return getRequiredPortfolioPositionMetadataFields(
    assetType,
    accountKind,
  ).every((field) => Boolean(normalizeOptionalText(input[field])));
}

function validateBasicPortfolioPositionInput(
  input: CreatePortfolioPositionInput,
):
  | {
      assetType: PortfolioPositionAssetType;
      normalizedLabel: string;
      ok: true;
    }
  | {
      code: 'invalidAssetType' | 'invalidMetadata' | 'missingLabel';
      ok: false;
    } {
  const normalizedLabel = input.label?.trim() ?? '';

  if (!normalizedLabel) {
    return { code: 'missingLabel', ok: false };
  }

  if (!isPortfolioPositionAssetType(input.assetType)) {
    return { code: 'invalidAssetType', ok: false };
  }

  if (hasInvalidOptionalPositionDate(input)) {
    return { code: 'invalidMetadata', ok: false };
  }

  return { assetType: input.assetType, normalizedLabel, ok: true };
}

function hasInvalidOptionalPositionDate(input: CreatePortfolioPositionInput) {
  const normalizedValue = normalizeOptionalText(input.bondMaturityDate);

  return Boolean(normalizedValue && !parseDateOnlyToUtcDate(normalizedValue));
}

function normalizeOptionalDate(value?: string | null) {
  const normalizedValue = normalizeOptionalText(value);

  return normalizedValue ? parseDateOnlyToUtcDate(normalizedValue) : null;
}
