'use server';

/**
 * @fileoverview Server actions for creating, updating, and deleting
 * account-level and position-linked portfolio transactions.
 */

import { requireCurrentProfile } from '@/lib/auth/profile-runtime';
import {
  PORTFOLIO_ACCOUNT_KIND_POSITION_TRANSACTION_KINDS,
  PORTFOLIO_TRANSACTION_KIND_LABELS,
} from '@/lib/constants/portfolio';
import { findPrismaPortfolioAccountByIdForProfile } from '@/lib/portfolio/portfolio-account-repository';
import { findPrismaPortfolioPositionByIdForProfileAndAccount } from '@/lib/portfolio/portfolio-position-repository';
import {
  createPrismaPortfolioTransaction,
  deletePrismaPortfolioTransaction,
  findPrismaPortfolioTransactionByIdForProfileAndAccount,
  listPrismaPortfolioTransactionsByAccountIdForProfile,
  updatePrismaPortfolioTransaction,
} from '@/lib/portfolio/portfolio-transaction-repository';
import {
  CREATE_PORTFOLIO_TRANSACTION_ERRORS,
  createPortfolioTransaction,
  type CreatePortfolioTransactionInput,
  updatePortfolioTransaction,
} from '@/lib/portfolio/portfolio-transactions';
import {
  CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS,
  MAX_PORTFOLIO_TRANSACTION_DESCRIPTION_LENGTH,
  type CreatePortfolioTransactionFormData,
  parseCreatePortfolioTransactionFormData,
} from '@/lib/validation/portfolio-transactions';
import type {
  PortfolioAccountDetail,
  PortfolioPositionAssetType,
} from '@/lib/types/portfolio';

import { type PortfolioTransactionFormState } from './portfolio-transaction-form-state';

/**
 * Server-action state returned by transaction deletion confirmations.
 */
export type DeletePortfolioTransactionState = {
  deletedTransactionId?: string | undefined;
  message: string | null;
  status: 'error' | 'idle' | 'success';
};

const INITIAL_DELETE_PORTFOLIO_TRANSACTION_STATE: DeletePortfolioTransactionState =
  {
    message: null,
    status: 'idle',
  };

const INVALID_TRANSACTION_KIND_MESSAGE = 'Le type d’opération est invalide';
const INVALID_EXECUTED_AT_MESSAGE = 'La date de l’opération est invalide';
const SELECT_POSITION_MESSAGE = 'Sélectionnez une position';
const INVALID_AMOUNT_MESSAGE =
  'Le montant doit être supérieur à 0 avec 2 décimales maximum';
const INVALID_QUANTITY_MESSAGE = 'La quantité doit être supérieure à 0';
const INVALID_UNIT_PRICE_MESSAGE = 'Le prix unitaire doit être supérieur à 0';
const INVALID_FEE_AMOUNT_MESSAGE = 'Les frais sont invalides';
const ACCOUNT_NOT_FOUND_MESSAGE = "Ce compte d'investissement est introuvable";
const POSITION_NOT_FOUND_MESSAGE = 'Cette position est introuvable';
const TRANSACTION_NOT_FOUND_MESSAGE = 'Cette opération est introuvable';
const CREATED_TRANSACTION_MESSAGE_PREFIX = 'Opération ajoutée';
const UPDATED_TRANSACTION_MESSAGE_PREFIX = 'Opération mise à jour';
const DELETED_TRANSACTION_MESSAGE_PREFIX = 'Opération supprimée';

type SubmitPortfolioTransactionOptions = {
  mode: 'create' | 'update';
};

type TransactionActionContext = {
  account: PortfolioAccountDetail;
  linkedPositionAssetType: PortfolioPositionAssetType | null;
  profileId: string;
  transactionId: string;
};

/**
 * Creates one account-level or position-linked transaction in the current
 * authenticated profile account.
 *
 * @param previousState Previous form state returned by the server action
 * reducer contract.
 * @param formData Raw browser form payload submitted by the transaction
 * dialog.
 * @returns The next form state, including field focus hints and a user-facing
 * success or error message.
 */
export async function createPortfolioTransactionAction(
  previousState: PortfolioTransactionFormState,
  formData: FormData,
): Promise<PortfolioTransactionFormState> {
  void previousState;

  return submitPortfolioTransaction(formData, {
    mode: 'create',
  });
}

/**
 * Updates one existing transaction in the current authenticated profile
 * account.
 *
 * @param previousState Previous form state returned by the server action
 * reducer contract.
 * @param formData Raw browser form payload submitted by the transaction edit
 * dialog.
 * @returns The next form state, including field focus hints and a user-facing
 * success or error message.
 */
export async function updatePortfolioTransactionAction(
  previousState: PortfolioTransactionFormState,
  formData: FormData,
): Promise<PortfolioTransactionFormState> {
  void previousState;

  return submitPortfolioTransaction(formData, {
    mode: 'update',
  });
}

/**
 * Deletes one existing transaction after validating ownership and account
 * membership.
 *
 * @param previousState Previous delete confirmation state.
 * @param formData Raw browser form payload submitted by the confirmation
 * dialog.
 * @returns The next delete confirmation state with one user-facing outcome
 * message.
 */
export async function deletePortfolioTransactionAction(
  previousState: DeletePortfolioTransactionState = INITIAL_DELETE_PORTFOLIO_TRANSACTION_STATE,
  formData: FormData,
): Promise<DeletePortfolioTransactionState> {
  void previousState;

  const currentProfile = await requireCurrentProfile();
  const accountId = getTransactionAccountId(formData);
  const transactionId = getTransactionId(formData);

  if (!accountId || !transactionId) {
    return {
      message: TRANSACTION_NOT_FOUND_MESSAGE,
      status: 'error',
    };
  }

  const transaction =
    await findPrismaPortfolioTransactionByIdForProfileAndAccount(
      currentProfile.profile.id,
      accountId,
      transactionId,
    );

  if (!transaction) {
    return {
      message: TRANSACTION_NOT_FOUND_MESSAGE,
      status: 'error',
    };
  }

  const deleted = await deletePrismaPortfolioTransaction({
    accountId,
    profileId: currentProfile.profile.id,
    transactionId,
  });

  if (!deleted) {
    return {
      message: TRANSACTION_NOT_FOUND_MESSAGE,
      status: 'error',
    };
  }

  return {
    deletedTransactionId: transactionId,
    message: `${DELETED_TRANSACTION_MESSAGE_PREFIX} : ${PORTFOLIO_TRANSACTION_KIND_LABELS[transaction.kind]}`,
    status: 'success',
  };
}

/**
 * Shares the account lookup, form parsing, and domain-service call used by
 * both the create and update flows.
 */
async function submitPortfolioTransaction(
  formData: FormData,
  options: SubmitPortfolioTransactionOptions,
): Promise<PortfolioTransactionFormState> {
  const actionContext = await resolveTransactionActionContext(
    formData,
    options,
  );

  if (!actionContext.ok) {
    return actionContext.state;
  }

  const parsedFormData = parseCreatePortfolioTransactionFormData(
    formData,
    actionContext.account.kind,
    actionContext.linkedPositionAssetType,
  );

  if (!parsedFormData.ok) {
    return getPortfolioTransactionFormErrorState(parsedFormData.code);
  }

  const transactionInput = buildTransactionServiceInput(
    actionContext,
    parsedFormData.data,
  );

  const result =
    options.mode === 'create'
      ? await createPortfolioTransaction(
          findAccessiblePortfolioAccountForActions,
          findPrismaPortfolioPositionByIdForProfileAndAccountForActions,
          createPrismaPortfolioTransaction,
          transactionInput,
          listPrismaPortfolioTransactionsByAccountIdForProfile,
        )
      : await updatePortfolioTransaction(
          findAccessiblePortfolioAccountForActions,
          findPrismaPortfolioPositionByIdForProfileAndAccountForActions,
          updatePrismaPortfolioTransaction,
          {
            ...transactionInput,
            transactionId: actionContext.transactionId,
          },
          listPrismaPortfolioTransactionsByAccountIdForProfile,
        );

  if (!result.ok) {
    return getPortfolioTransactionServiceErrorState(result.code);
  }

  return {
    amountError: null,
    focusField: null,
    message: `${getSubmitSuccessMessagePrefix(options.mode)} : ${PORTFOLIO_TRANSACTION_KIND_LABELS[result.transaction.kind]}`,
    status: 'success',
    transaction: result.transaction,
  };
}

/**
 * Resolves the authenticated profile, target account, and optional transaction
 * target required before the account-kind parser can run.
 */
async function resolveTransactionActionContext(
  formData: FormData,
  options: SubmitPortfolioTransactionOptions,
): Promise<
  | {
      ok: true;
      account: PortfolioAccountDetail;
      linkedPositionAssetType: PortfolioPositionAssetType | null;
      profileId: string;
      transactionId: string;
    }
  | { ok: false; state: PortfolioTransactionFormState }
> {
  const currentProfile = await requireCurrentProfile();
  const accountId = getTransactionAccountId(formData);

  if (!accountId) {
    return {
      ok: false,
      state: getPortfolioTransactionFormErrorState(
        CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.invalidAccountId,
      ),
    };
  }

  const account = await findPrismaPortfolioAccountByIdForProfile(
    currentProfile.profile.id,
    accountId,
  );

  if (!account) {
    return {
      ok: false,
      state: getPortfolioTransactionServiceErrorState(
        CREATE_PORTFOLIO_TRANSACTION_ERRORS.accountNotFound,
      ),
    };
  }

  const transactionId =
    options.mode === 'update' ? getTransactionId(formData) : '';

  if (options.mode === 'update') {
    const hasEditableTransaction = await canEditTransaction(
      currentProfile.profile.id,
      account.id,
      transactionId,
    );

    if (!hasEditableTransaction) {
      return {
        ok: false,
        state: getTransactionNotFoundState(),
      };
    }
  }

  const linkedPositionAssetType = await resolveSubmittedPositionAssetType(
    currentProfile.profile.id,
    account.id,
    formData,
    account.kind,
  );

  return {
    ok: true,
    account,
    linkedPositionAssetType,
    profileId: currentProfile.profile.id,
    transactionId,
  };
}

/**
 * Checks whether the submitted update target still belongs to the current
 * authenticated profile and account.
 */
async function canEditTransaction(
  profileId: string,
  accountId: string,
  transactionId: string,
) {
  if (!transactionId) {
    return false;
  }

  const existingTransaction =
    await findPrismaPortfolioTransactionByIdForProfileAndAccount(
      profileId,
      accountId,
      transactionId,
    );

  return Boolean(existingTransaction);
}

/**
 * Normalizes parsed form data into the domain-service input shared by the
 * create and update transaction flows.
 */
function buildTransactionServiceInput(
  context: TransactionActionContext,
  data: CreatePortfolioTransactionFormData,
): CreatePortfolioTransactionInput {
  return {
    profileId: context.profileId,
    accountKind: context.account.kind,
    accountId: data.accountId,
    kind: data.kind,
    executedAt: data.executedAt,
    amount: 'amount' in data ? data.amount : undefined,
    description: data.description,
    positionAssetType: context.linkedPositionAssetType,
    positionId: 'positionId' in data ? data.positionId : undefined,
    quantity: 'quantity' in data ? data.quantity : undefined,
    unitPrice: 'unitPrice' in data ? data.unitPrice : undefined,
    feeAmount: 'feeAmount' in data ? data.feeAmount : undefined,
  };
}

/**
 * Narrows one accessible account lookup to the contract expected by the
 * transaction service.
 */
async function findAccessiblePortfolioAccountForActions(
  profileId: string,
  accountId: string,
) {
  return findPrismaPortfolioAccountByIdForProfile(profileId, accountId);
}

/**
 * Narrows one accessible position lookup to the contract expected by the
 * transaction service.
 */
async function findPrismaPortfolioPositionByIdForProfileAndAccountForActions(
  profileId: string,
  accountId: string,
  positionId: string,
) {
  return findPrismaPortfolioPositionByIdForProfileAndAccount(
    profileId,
    accountId,
    positionId,
  );
}

/**
 * Extracts the raw account identifier before the account-kind-specific parser
 * can run.
 */
function getTransactionAccountId(formData: FormData) {
  return formData.get('accountId')?.toString().trim() ?? '';
}

/**
 * Looks up the selected position type early so form parsing and domain
 * validation can apply the same position capability rules.
 */
async function resolveSubmittedPositionAssetType(
  profileId: string,
  accountId: string,
  formData: FormData,
  accountKind: PortfolioAccountDetail['kind'],
) {
  const rawKind = formData.get('kind')?.toString().trim() ?? '';

  if (
    !PORTFOLIO_ACCOUNT_KIND_POSITION_TRANSACTION_KINDS[accountKind].some(
      (kind) => kind === rawKind,
    )
  ) {
    return null;
  }

  const positionId = formData.get('positionId')?.toString().trim() ?? '';

  if (!positionId) {
    return null;
  }

  const position = await findPrismaPortfolioPositionByIdForProfileAndAccount(
    profileId,
    accountId,
    positionId,
  );

  return position?.assetType ?? null;
}

/**
 * Extracts one target transaction identifier from the submitted form payload.
 */
function getTransactionId(formData: FormData) {
  return formData.get('transactionId')?.toString().trim() ?? '';
}

/**
 * Chooses the user-facing success-message prefix for one submission mode.
 */
function getSubmitSuccessMessagePrefix(
  mode: SubmitPortfolioTransactionOptions['mode'],
) {
  return mode === 'create'
    ? CREATED_TRANSACTION_MESSAGE_PREFIX
    : UPDATED_TRANSACTION_MESSAGE_PREFIX;
}

/**
 * Maps transaction form-parser failures to one UI-focused form state.
 */
function getPortfolioTransactionFormErrorState(
  code: (typeof CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS)[keyof typeof CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS],
): PortfolioTransactionFormState {
  if (
    code === CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.invalidAccountId ||
    code === CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.invalidKind
  ) {
    return {
      amountError: null,
      focusField: null,
      message: INVALID_TRANSACTION_KIND_MESSAGE,
      status: 'error',
    };
  }

  if (code === CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.invalidExecutedAt) {
    return {
      amountError: null,
      focusField: 'executedAt',
      message: INVALID_EXECUTED_AT_MESSAGE,
      status: 'error',
    };
  }

  if (code === CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.invalidPositionId) {
    return {
      amountError: null,
      focusField: 'positionId',
      message: SELECT_POSITION_MESSAGE,
      status: 'error',
    };
  }

  if (code === CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.invalidAmount) {
    return {
      amountError: INVALID_AMOUNT_MESSAGE,
      focusField: 'amount',
      message: INVALID_AMOUNT_MESSAGE,
      status: 'error',
    };
  }

  if (code === CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.invalidQuantity) {
    return {
      amountError: null,
      focusField: 'quantity',
      message: INVALID_QUANTITY_MESSAGE,
      status: 'error',
    };
  }

  if (code === CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.invalidUnitPrice) {
    return {
      amountError: null,
      focusField: 'unitPrice',
      message: INVALID_UNIT_PRICE_MESSAGE,
      status: 'error',
    };
  }

  if (code === CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.invalidFeeAmount) {
    return {
      amountError: null,
      focusField: 'feeAmount',
      message: INVALID_FEE_AMOUNT_MESSAGE,
      status: 'error',
    };
  }

  return {
    amountError: null,
    focusField: null,
    message: `La note dépasse ${MAX_PORTFOLIO_TRANSACTION_DESCRIPTION_LENGTH} caractères`,
    status: 'error',
  };
}

/**
 * Maps transaction-service failures to one UI-focused form state.
 */
function getPortfolioTransactionServiceErrorState(
  code: (typeof CREATE_PORTFOLIO_TRANSACTION_ERRORS)[keyof typeof CREATE_PORTFOLIO_TRANSACTION_ERRORS],
): PortfolioTransactionFormState {
  if (code === CREATE_PORTFOLIO_TRANSACTION_ERRORS.accountNotFound) {
    return {
      amountError: null,
      focusField: null,
      message: ACCOUNT_NOT_FOUND_MESSAGE,
      status: 'error',
    };
  }

  if (code === CREATE_PORTFOLIO_TRANSACTION_ERRORS.positionNotFound) {
    return {
      amountError: null,
      focusField: 'positionId',
      message: POSITION_NOT_FOUND_MESSAGE,
      status: 'error',
    };
  }

  if (code === CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidExecutedAt) {
    return {
      amountError: null,
      focusField: 'executedAt',
      message: INVALID_EXECUTED_AT_MESSAGE,
      status: 'error',
    };
  }

  if (code === CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidPositionId) {
    return {
      amountError: null,
      focusField: 'positionId',
      message: SELECT_POSITION_MESSAGE,
      status: 'error',
    };
  }

  if (code === CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidAmount) {
    return {
      amountError: INVALID_AMOUNT_MESSAGE,
      focusField: 'amount',
      message: INVALID_AMOUNT_MESSAGE,
      status: 'error',
    };
  }

  if (code === CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidQuantity) {
    return {
      amountError: null,
      focusField: 'quantity',
      message: INVALID_QUANTITY_MESSAGE,
      status: 'error',
    };
  }

  if (code === CREATE_PORTFOLIO_TRANSACTION_ERRORS.sellExceedsHolding) {
    return {
      amountError: null,
      focusField: 'quantity',
      message: 'La vente ne peut pas dépasser la quantité détenue',
      status: 'error',
    };
  }

  if (code === CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidUnitPrice) {
    return {
      amountError: null,
      focusField: 'unitPrice',
      message: INVALID_UNIT_PRICE_MESSAGE,
      status: 'error',
    };
  }

  if (code === CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidFeeAmount) {
    return {
      amountError: null,
      focusField: 'feeAmount',
      message: INVALID_FEE_AMOUNT_MESSAGE,
      status: 'error',
    };
  }

  return {
    amountError: null,
    focusField: null,
    message: INVALID_TRANSACTION_KIND_MESSAGE,
    status: 'error',
  };
}

/**
 * Returns the generic not-found state used when one edit or delete target no
 * longer belongs to the current account.
 */
function getTransactionNotFoundState(): PortfolioTransactionFormState {
  return {
    amountError: null,
    focusField: null,
    message: TRANSACTION_NOT_FOUND_MESSAGE,
    status: 'error',
  };
}
