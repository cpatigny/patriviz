/**
 * @fileoverview Pure portfolio-position service helpers for validation and
 * mutations.
 */

import { PORTFOLIO_POSITION_ASSET_TYPES } from '@/lib/constants/portfolio';
import type {
  PortfolioPositionAssetType,
  PortfolioPositionSummary,
} from '@/lib/types/portfolio';

export const CREATE_PORTFOLIO_POSITION_ERRORS = {
  accountNotFound: 'ACCOUNT_NOT_FOUND',
  invalidAssetType: 'INVALID_ASSET_TYPE',
  invalidQuantity: 'INVALID_QUANTITY',
  missingLabel: 'MISSING_LABEL',
} as const;

export const UPDATE_PORTFOLIO_POSITION_ERRORS = {
  invalidAssetType: 'INVALID_ASSET_TYPE',
  invalidQuantity: 'INVALID_QUANTITY',
  missingLabel: 'MISSING_LABEL',
  positionNotFound: 'POSITION_NOT_FOUND',
} as const;

export const DELETE_PORTFOLIO_POSITION_ERRORS = {
  positionNotFound: 'POSITION_NOT_FOUND',
} as const;

export type CreatePortfolioPositionErrorCode =
  (typeof CREATE_PORTFOLIO_POSITION_ERRORS)[keyof typeof CREATE_PORTFOLIO_POSITION_ERRORS];

export type UpdatePortfolioPositionErrorCode =
  (typeof UPDATE_PORTFOLIO_POSITION_ERRORS)[keyof typeof UPDATE_PORTFOLIO_POSITION_ERRORS];

export type DeletePortfolioPositionErrorCode =
  (typeof DELETE_PORTFOLIO_POSITION_ERRORS)[keyof typeof DELETE_PORTFOLIO_POSITION_ERRORS];

export type CreatePortfolioPositionInput = {
  accountId: string;
  assetType?: string | null | undefined;
  isin?: string | null | undefined;
  label?: string | null | undefined;
  profileId: string;
  quantity?: string | null | undefined;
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

export type PersistPortfolioPositionInput = {
  assetType: PortfolioPositionAssetType;
  isin: string | null;
  label: string;
  portfolioAccountId: string;
  quantity: string;
  symbol: string | null;
};

export type UpdatePersistPortfolioPositionInput =
  PersistPortfolioPositionInput & {
    positionId: string;
  };

export type PersistPortfolioPosition = (
  input: PersistPortfolioPositionInput,
) => Promise<PortfolioPositionSummary>;

export type UpdatePersistPortfolioPosition = (
  input: UpdatePersistPortfolioPositionInput,
) => Promise<PortfolioPositionSummary>;

export type DeletePersistPortfolioPosition = (
  positionId: string,
) => Promise<void>;

export type FindAccessiblePortfolioAccount = (
  profileId: string,
  accountId: string,
) => Promise<{ id: string } | null>;

export type FindAccessiblePortfolioPosition = (
  profileId: string,
  accountId: string,
  positionId: string,
) => Promise<{ id: string; portfolioAccountId: string } | null>;

export type CreatePortfolioPositionResult =
  | { ok: true; position: PortfolioPositionSummary }
  | { code: CreatePortfolioPositionErrorCode; ok: false };

export type UpdatePortfolioPositionResult =
  | { ok: true; position: PortfolioPositionSummary }
  | { code: UpdatePortfolioPositionErrorCode; ok: false };

export type DeletePortfolioPositionResult =
  | { ok: true }
  | { code: DeletePortfolioPositionErrorCode; ok: false };

/**
 * Creates a normalized manual position for one profile-owned investment
 * account.
 */
export async function createPortfolioPosition(
  findAccessiblePortfolioAccount: FindAccessiblePortfolioAccount,
  persistPortfolioPosition: PersistPortfolioPosition,
  input: CreatePortfolioPositionInput,
): Promise<CreatePortfolioPositionResult> {
  const normalizedLabel = input.label?.trim() ?? '';

  if (!normalizedLabel) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_POSITION_ERRORS.missingLabel,
    };
  }

  if (!isPortfolioPositionAssetType(input.assetType)) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_POSITION_ERRORS.invalidAssetType,
    };
  }

  const normalizedQuantity = normalizeQuantity(input.quantity);

  if (!normalizedQuantity) {
    return {
      ok: false,
      code: CREATE_PORTFOLIO_POSITION_ERRORS.invalidQuantity,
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

  const position = await persistPortfolioPosition({
    portfolioAccountId: accessibleAccount.id,
    assetType: input.assetType,
    isin: normalizeOptionalIsin(input.isin),
    label: normalizedLabel,
    quantity: normalizedQuantity,
    symbol: normalizeOptionalText(input.symbol),
  });

  return {
    ok: true,
    position,
  };
}

/**
 * Updates one existing manual position that belongs to the current profile.
 */
export async function updatePortfolioPosition(
  findAccessiblePortfolioPosition: FindAccessiblePortfolioPosition,
  persistPortfolioPosition: UpdatePersistPortfolioPosition,
  input: UpdatePortfolioPositionInput,
): Promise<UpdatePortfolioPositionResult> {
  const normalizedLabel = input.label?.trim() ?? '';

  if (!normalizedLabel) {
    return {
      ok: false,
      code: UPDATE_PORTFOLIO_POSITION_ERRORS.missingLabel,
    };
  }

  if (!isPortfolioPositionAssetType(input.assetType)) {
    return {
      ok: false,
      code: UPDATE_PORTFOLIO_POSITION_ERRORS.invalidAssetType,
    };
  }

  const normalizedQuantity = normalizeQuantity(input.quantity);

  if (!normalizedQuantity) {
    return {
      ok: false,
      code: UPDATE_PORTFOLIO_POSITION_ERRORS.invalidQuantity,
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

  const position = await persistPortfolioPosition({
    positionId: accessiblePosition.id,
    portfolioAccountId: accessiblePosition.portfolioAccountId,
    assetType: input.assetType,
    isin: normalizeOptionalIsin(input.isin),
    label: normalizedLabel,
    quantity: normalizedQuantity,
    symbol: normalizeOptionalText(input.symbol),
  });

  return {
    ok: true,
    position,
  };
}

/**
 * Deletes one existing manual position that belongs to the current profile.
 */
export async function deletePortfolioPosition(
  findAccessiblePortfolioPosition: FindAccessiblePortfolioPosition,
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

  await deletePersistPortfolioPosition(accessiblePosition.id);

  return { ok: true };
}

function isPortfolioPositionAssetType(
  value?: string | null,
): value is PortfolioPositionAssetType {
  return Object.values(PORTFOLIO_POSITION_ASSET_TYPES).includes(
    value as PortfolioPositionAssetType,
  );
}

function normalizeOptionalText(value?: string | null) {
  const normalizedValue = value?.trim() ?? '';

  return normalizedValue ? normalizedValue : null;
}

function normalizeOptionalIsin(value?: string | null) {
  const normalizedValue = value?.trim().toUpperCase() ?? '';

  return normalizedValue ? normalizedValue : null;
}

function normalizeQuantity(value?: string | null) {
  const normalizedValue = value?.trim() ?? '';

  if (!normalizedValue) {
    return null;
  }

  const parsedQuantity = Number(normalizedValue);

  if (!Number.isFinite(parsedQuantity) || parsedQuantity <= 0) {
    return null;
  }

  return normalizedValue;
}
