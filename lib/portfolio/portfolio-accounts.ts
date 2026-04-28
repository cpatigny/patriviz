/**
 * @fileoverview Pure portfolio-account service helpers for validation and
 * creation.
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

export type CreatePortfolioAccountErrorCode =
  (typeof CREATE_PORTFOLIO_ACCOUNT_ERRORS)[keyof typeof CREATE_PORTFOLIO_ACCOUNT_ERRORS];

export type CreatePortfolioAccountInput = {
  institution?: string | null | undefined;
  kind?: string | null | undefined;
  name?: string | null | undefined;
  profileId: string;
};

export type PersistPortfolioAccountInput = {
  currency: string;
  institution: string | null;
  kind: PortfolioAccountKind;
  name: string;
  profileId: string;
};

export type PersistPortfolioAccount = (
  input: PersistPortfolioAccountInput,
) => Promise<PortfolioAccountSummary>;

export type CreatePortfolioAccountResult =
  | { account: PortfolioAccountSummary; ok: true }
  | { code: CreatePortfolioAccountErrorCode; ok: false };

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
    name: normalizedName,
    kind: input.kind,
    institution: normalizeOptionalText(input.institution),
    currency: DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY,
  });

  return {
    ok: true,
    account,
  };
}

function isPortfolioAccountKind(
  value?: string | null,
): value is PortfolioAccountKind {
  return Object.values(PORTFOLIO_ACCOUNT_KINDS).includes(
    value as PortfolioAccountKind,
  );
}

function normalizeOptionalText(value?: string | null) {
  const normalizedValue = value?.trim() ?? '';

  return normalizedValue ? normalizedValue : null;
}
