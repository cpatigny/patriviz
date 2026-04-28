/**
 * @fileoverview Pure portfolio-position service helpers for validation and
 * creation.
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

export type CreatePortfolioPositionErrorCode =
  (typeof CREATE_PORTFOLIO_POSITION_ERRORS)[keyof typeof CREATE_PORTFOLIO_POSITION_ERRORS];

export type CreatePortfolioPositionInput = {
  accountId: string;
  assetType?: string | null | undefined;
  isin?: string | null | undefined;
  label?: string | null | undefined;
  profileId: string;
  quantity?: string | null | undefined;
  symbol?: string | null | undefined;
};

export type PersistPortfolioPositionInput = {
  assetType: PortfolioPositionAssetType;
  isin: string | null;
  label: string;
  portfolioAccountId: string;
  quantity: string;
  symbol: string | null;
};

export type PersistPortfolioPosition = (
  input: PersistPortfolioPositionInput,
) => Promise<PortfolioPositionSummary>;

export type FindAccessiblePortfolioAccount = (
  profileId: string,
  accountId: string,
) => Promise<{ id: string } | null>;

export type CreatePortfolioPositionResult =
  | { ok: true; position: PortfolioPositionSummary }
  | { code: CreatePortfolioPositionErrorCode; ok: false };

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
    label: normalizedLabel,
    symbol: normalizeOptionalText(input.symbol),
    isin: normalizeOptionalIsin(input.isin),
    assetType: input.assetType,
    quantity: normalizedQuantity,
  });

  return {
    ok: true,
    position,
  };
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
