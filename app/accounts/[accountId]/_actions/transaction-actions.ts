'use server';

/**
 * @fileoverview Server actions for creating, updating, and deleting
 * account-level and position-linked portfolio transactions.
 */

import { requireCurrentProfile } from '@/lib/auth/profile-runtime';
import type { ProfileSummary } from '@/lib/auth/profile';
import { invalidatePortfolioCachesForAccount } from '@/lib/cache/portfolio-cache-invalidation';
import {
  actionErrorState,
  actionSuccessState,
} from '@/lib/actions/action-state';
import {
  assertCanCreatePortfolioTransactions,
  withBillingQuotaLock,
} from '@/lib/billing/billing-usage';
import { PORTFOLIO_TRANSACTION_KIND_LABELS } from '@/lib/constants/portfolio';
import { findPrismaPortfolioAccountByIdForProfile } from '@/lib/portfolio/portfolio-account-repository';
import {
  PORTFOLIO_ANALYTICS_REBUILD_REASONS,
  recomputePortfolioAnalyticsForTouchedAccounts,
} from '@/lib/portfolio/portfolio-analytics-aggregate-rebuild';
import { findPrismaPortfolioPositionByIdForProfileAndAccount } from '@/lib/portfolio/portfolio-position-repository';
import { getPortfolioTransactionKindDisplayLabel } from '@/lib/portfolio/portfolio-position-transaction-rules';
import { isPortfolioPositionLinkedTransactionKind } from '@/lib/portfolio/portfolio-transaction-kind-policy';
import {
  createPrismaPortfolioArbitrage,
  createPrismaPortfolioTransaction,
  deletePrismaPortfolioTransaction,
  findPrismaEditablePortfolioTransactionByIdForProfileAndAccount,
  listPrismaPortfolioTransactionLedgerByAccountIdForProfile,
  updatePrismaPortfolioTransaction,
} from '@/lib/portfolio/portfolio-transaction-repository';
import {
  CREATE_PORTFOLIO_TRANSACTION_ERRORS,
  PortfolioTransactionPersistenceError,
  createPortfolioArbitrage,
  createPortfolioTransaction,
  type CreatePortfolioTransactionInput,
  type FindAccessiblePortfolioPosition,
  updatePortfolioTransaction,
} from '@/lib/portfolio/portfolio-transactions';
import {
  CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS,
  MAX_PORTFOLIO_TRANSACTION_DESCRIPTION_LENGTH,
  type CreatePortfolioArbitrageFormData,
  type CreatePortfolioTransactionFormData,
  parseCreatePortfolioArbitrageFormData,
  parseCreatePortfolioTransactionFormData,
} from '@/lib/validation/portfolio-transactions';
import { isDateOnlyOnOrAfterDate } from '@/lib/validation/date-only';
import { enforceCurrentProfileRateLimit } from '@/lib/rate-limit/actions';
import { RATE_LIMIT_POLICY_NAMES } from '@/lib/rate-limit/policies';
import type {
  PortfolioAccountDetail,
  PortfolioPositionAssetType,
} from '@/lib/types/portfolio';

import { type PortfolioTransactionFormState } from '../_components/portfolio-transaction-form-state';

/**
 * Server-action state returned by transaction deletion confirmations.
 */
export type DeletePortfolioTransactionState = {
  deletedTransactionId?: string | undefined;
  message: string | null;
  status: 'error' | 'idle' | 'success';
};

const getInitialDeletePortfolioTransactionState =
  (): DeletePortfolioTransactionState => ({
    message: null,
    status: 'idle',
  });

const INVALID_TRANSACTION_KIND_MESSAGE = 'Le type d’opération est invalide';
const INVALID_EXECUTED_AT_MESSAGE = 'La date de l’opération est invalide';
const FUTURE_EXECUTED_AT_MESSAGE =
  'La date de l’opération ne peut pas être dans le futur';
const SELECT_POSITION_MESSAGE = 'Sélectionnez un support';
const INVALID_AMOUNT_MESSAGE =
  'Le montant doit être supérieur à 0 avec 2 décimales maximum';
const INVALID_QUANTITY_MESSAGE = 'La quantité doit être supérieure à 0';
const INVALID_UNIT_PRICE_MESSAGE = 'Le prix unitaire doit être supérieur à 0';
const INVALID_FEE_AMOUNT_MESSAGE = 'Les frais sont invalides';
const ACCOUNT_NOT_FOUND_MESSAGE = "Ce compte d'investissement est introuvable";
const POSITION_NOT_FOUND_MESSAGE = 'Ce support est introuvable';
const TRANSACTION_NOT_FOUND_MESSAGE = 'Cette opération est introuvable';
const CREATED_TRANSACTION_MESSAGE_PREFIX = 'Opération ajoutée';
const UPDATED_TRANSACTION_MESSAGE_PREFIX = 'Opération mise à jour';
const DELETED_TRANSACTION_MESSAGE_PREFIX = 'Opération supprimée';
const CREATED_ARBITRAGE_MESSAGE = 'Arbitrage ajouté';
const LEDGER_INTEGRITY_MESSAGE =
  'Cette modification rendrait une détention négative';
const DUPLICATE_POSITION_OPENING_MESSAGE =
  'Ce support possède déjà une position initiale';
const POSITION_OPENING_AFTER_HISTORY_MESSAGE =
  'La position initiale doit être datée avant les autres opérations de ce support';
const TRANSACTION_BEFORE_ACCOUNT_OPENED_MESSAGE =
  'La date de l’opération ne peut pas être antérieure à l’ouverture du compte';

type SubmitPortfolioTransactionOptions = {
  mode: 'create' | 'update';
};

type TransactionActionContext = {
  account: PortfolioAccountDetail;
  editableTransaction: PortfolioTransactionFormState['transaction'] | null;
  linkedPositionAssetType: PortfolioPositionAssetType | null;
  profile: ProfileSummary;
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
 * Creates one support-to-support arbitrage in the current authenticated
 * profile account.
 *
 * @param previousState Previous form state returned by the server action
 * reducer contract.
 * @param formData Raw browser form payload submitted by the arbitrage dialog.
 * @returns The next form state containing both created transaction rows.
 */
export async function createPortfolioArbitrageAction(
  previousState: PortfolioTransactionFormState,
  formData: FormData,
): Promise<PortfolioTransactionFormState> {
  void previousState;

  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const rateLimit = await enforceCurrentProfileRateLimit({
    action: 'createPortfolioArbitrageAction',
    currentProfile,
    policyName: RATE_LIMIT_POLICY_NAMES.mutationDefault,
    scope: getTransactionAccountId(formData),
  });

  if (!rateLimit.ok) {
    return getPortfolioTransactionRateLimitErrorState(rateLimit.message);
  }

  const parsedFormData = parseCreatePortfolioArbitrageFormData(formData);

  if (!parsedFormData.ok) {
    return getPortfolioTransactionFormErrorState(parsedFormData.code);
  }

  const account = await findPrismaPortfolioAccountByIdForProfile(
    currentProfile.profile.id,
    parsedFormData.data.accountId,
  );

  if (!account) {
    return getPortfolioTransactionServiceErrorState(
      CREATE_PORTFOLIO_TRANSACTION_ERRORS.accountNotFound,
    );
  }

  if (
    !isDateOnlyOnOrAfterDate(parsedFormData.data.executedAt, account.openedAt)
  ) {
    return getTransactionBeforeAccountOpenedState();
  }

  const result = await withBillingQuotaLock(
    currentProfile.profile.id,
    async () => {
      const quota = await assertCanCreatePortfolioTransactions(
        currentProfile.profile.id,
        2,
      );

      if (!quota.ok) {
        return quota;
      }

      return createPortfolioArbitrage(
        findAccessiblePortfolioAccountForActions,
        findPrismaPortfolioPositionByIdForProfileAndAccountForActions,
        createPrismaPortfolioArbitrage,
        buildArbitrageServiceInput(
          currentProfile.profile.id,
          account.kind,
          parsedFormData.data,
        ),
        listPrismaPortfolioTransactionLedgerByAccountIdForProfile,
      );
    },
  );

  if (!result.ok && 'message' in result) {
    return getPortfolioTransactionQuotaErrorState(result.message);
  }

  if (!result.ok) {
    return getPortfolioTransactionServiceErrorState(result.code);
  }

  await recomputePortfolioAnalyticsAfterTransactionMutation(
    currentProfile.profile.id,
    account.id,
  );
  await invalidatePortfolioCachesForAccount({
    accountId: account.id,
    profile: currentProfile.profile,
  });

  return actionSuccessState({
    amountError: null,
    focusField: null,
    message: CREATED_ARBITRAGE_MESSAGE,
    transaction: result.transactions[0],
    transactions: result.transactions,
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
  previousState: DeletePortfolioTransactionState = getInitialDeletePortfolioTransactionState(),
  formData: FormData,
): Promise<DeletePortfolioTransactionState> {
  void previousState;

  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const rateLimit = await enforceCurrentProfileRateLimit({
    action: 'deletePortfolioTransactionAction',
    currentProfile,
    policyName: RATE_LIMIT_POLICY_NAMES.sensitiveMutation,
    scope: getTransactionId(formData),
  });

  if (!rateLimit.ok) {
    return actionErrorState({
      message: rateLimit.message,
    });
  }

  const accountId = getTransactionAccountId(formData);
  const transactionId = getTransactionId(formData);

  if (!accountId || !transactionId) {
    return actionErrorState({
      message: TRANSACTION_NOT_FOUND_MESSAGE,
    });
  }

  const transaction =
    await findPrismaEditablePortfolioTransactionByIdForProfileAndAccount(
      currentProfile.profile.id,
      accountId,
      transactionId,
    );

  if (!transaction) {
    return actionErrorState({
      message: TRANSACTION_NOT_FOUND_MESSAGE,
    });
  }

  let deleted = false;

  try {
    deleted = await deletePrismaPortfolioTransaction({
      accountId,
      profileId: currentProfile.profile.id,
      transactionId,
    });
  } catch (error) {
    if (
      error instanceof PortfolioTransactionPersistenceError &&
      error.code === CREATE_PORTFOLIO_TRANSACTION_ERRORS.sellExceedsHolding
    ) {
      return actionErrorState({
        message: LEDGER_INTEGRITY_MESSAGE,
      });
    }

    throw error;
  }

  if (!deleted) {
    return actionErrorState({
      message: TRANSACTION_NOT_FOUND_MESSAGE,
    });
  }

  await recomputePortfolioAnalyticsAfterTransactionMutation(
    currentProfile.profile.id,
    accountId,
  );
  await invalidatePortfolioCachesForAccount({
    accountId,
    profile: currentProfile.profile,
  });

  return actionSuccessState({
    deletedTransactionId: transactionId,
    message: `${DELETED_TRANSACTION_MESSAGE_PREFIX} : ${PORTFOLIO_TRANSACTION_KIND_LABELS[transaction.kind]}`,
  });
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

  if (
    !isDateOnlyOnOrAfterDate(
      parsedFormData.data.executedAt,
      actionContext.account.openedAt,
    )
  ) {
    return getTransactionBeforeAccountOpenedState();
  }

  const transactionInput = buildTransactionServiceInput(
    actionContext,
    parsedFormData.data,
  );
  const findAccessiblePosition =
    createFindAccessiblePortfolioPositionForTransaction(actionContext);

  const result =
    options.mode === 'create'
      ? await withBillingQuotaLock(actionContext.profileId, async () => {
          const quota = await assertCanCreatePortfolioTransactions(
            actionContext.profileId,
            1,
          );

          if (!quota.ok) {
            return quota;
          }

          return createPortfolioTransaction(
            findAccessiblePortfolioAccountForActions,
            findAccessiblePosition,
            createPrismaPortfolioTransaction,
            transactionInput,
            listPrismaPortfolioTransactionLedgerByAccountIdForProfile,
          );
        })
      : await updatePortfolioTransaction(
          findAccessiblePortfolioAccountForActions,
          findAccessiblePosition,
          updatePrismaPortfolioTransaction,
          {
            ...transactionInput,
            transactionId: actionContext.transactionId,
          },
          listPrismaPortfolioTransactionLedgerByAccountIdForProfile,
        );

  if (!result.ok && 'message' in result) {
    return getPortfolioTransactionQuotaErrorState(result.message);
  }

  if (!result.ok) {
    return getPortfolioTransactionServiceErrorState(result.code);
  }

  await recomputePortfolioAnalyticsAfterTransactionMutation(
    actionContext.profileId,
    actionContext.account.id,
  );
  await invalidatePortfolioCachesForAccount({
    accountId: actionContext.account.id,
    profile: actionContext.profile,
  });

  return actionSuccessState({
    amountError: null,
    focusField: null,
    message: `${getSubmitSuccessMessagePrefix(options.mode)} : ${getPortfolioTransactionKindDisplayLabel(result.transaction.kind, result.transaction.assetType, actionContext.account.kind)}`,
    transaction: result.transaction,
  });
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
      editableTransaction: PortfolioTransactionFormState['transaction'] | null;
      linkedPositionAssetType: PortfolioPositionAssetType | null;
      profile: ProfileSummary;
      profileId: string;
      transactionId: string;
    }
  | { ok: false; state: PortfolioTransactionFormState }
> {
  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const rateLimit = await enforceCurrentProfileRateLimit({
    action:
      options.mode === 'create'
        ? 'createPortfolioTransactionAction'
        : 'updatePortfolioTransactionAction',
    currentProfile,
    policyName: RATE_LIMIT_POLICY_NAMES.mutationDefault,
    scope:
      options.mode === 'create'
        ? getTransactionAccountId(formData)
        : getTransactionId(formData),
  });

  if (!rateLimit.ok) {
    return {
      ok: false,
      state: getPortfolioTransactionRateLimitErrorState(rateLimit.message),
    };
  }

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
  let editableTransaction: PortfolioTransactionFormState['transaction'] | null =
    null;

  if (options.mode === 'update') {
    editableTransaction = await findEditableTransaction(
      currentProfile.profile.id,
      account.id,
      transactionId,
    );

    if (!editableTransaction) {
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
    editableTransaction,
  );

  return {
    ok: true,
    account,
    editableTransaction,
    linkedPositionAssetType,
    profile: currentProfile.profile,
    profileId: currentProfile.profile.id,
    transactionId,
  };
}

/**
 * Checks whether the submitted update target still belongs to the current
 * authenticated profile and account.
 */
async function findEditableTransaction(
  profileId: string,
  accountId: string,
  transactionId: string,
) {
  if (!transactionId) {
    return null;
  }

  return findPrismaEditablePortfolioTransactionByIdForProfileAndAccount(
    profileId,
    accountId,
    transactionId,
  );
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

function buildArbitrageServiceInput(
  profileId: string,
  accountKind: PortfolioAccountDetail['kind'],
  data: CreatePortfolioArbitrageFormData,
) {
  return {
    profileId,
    accountKind,
    accountId: data.accountId,
    amount: data.amount,
    description: data.description,
    executedAt: data.executedAt,
    feeAmount: data.feeAmount,
    sourcePositionId: data.sourcePositionId,
    targetPositionId: data.targetPositionId,
  };
}

async function recomputePortfolioAnalyticsAfterTransactionMutation(
  profileId: string,
  accountId: string,
) {
  await recomputePortfolioAnalyticsForTouchedAccounts({
    accountIds: [accountId],
    profileId,
    reason: PORTFOLIO_ANALYTICS_REBUILD_REASONS.mutation,
  });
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
 * Builds the position lookup used by the transaction service. Update flows may
 * keep the same archived linked position by falling back to the transaction
 * snapshot after the active-position lookup fails.
 */
function createFindAccessiblePortfolioPositionForTransaction(
  context: TransactionActionContext,
): FindAccessiblePortfolioPosition {
  return async (profileId, accountId, positionId) => {
    const activePosition =
      await findPrismaPortfolioPositionByIdForProfileAndAccountForActions(
        profileId,
        accountId,
        positionId,
      );

    if (activePosition) {
      return activePosition;
    }

    return getEditableTransactionPositionSnapshot(context, positionId);
  };
}

function getEditableTransactionPositionSnapshot(
  context: TransactionActionContext,
  positionId: string,
) {
  const transaction = context.editableTransaction;

  if (
    !transaction?.assetType ||
    transaction.portfolioPositionId !== positionId
  ) {
    return null;
  }

  return {
    assetType: transaction.assetType,
    id: positionId,
    isin: transaction.assetIsin,
    label: transaction.assetLabel,
    symbol: transaction.assetSymbol,
  };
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
  editableTransaction: PortfolioTransactionFormState['transaction'] | null,
) {
  const rawKind = formData.get('kind')?.toString().trim() ?? '';

  if (!isPortfolioPositionLinkedTransactionKind(accountKind, rawKind)) {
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

  if (position) {
    return position.assetType;
  }

  if (
    editableTransaction?.assetType &&
    editableTransaction.portfolioPositionId === positionId
  ) {
    return editableTransaction.assetType;
  }

  return null;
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
    return actionErrorState({
      amountError: null,
      focusField: null,
      message: INVALID_TRANSACTION_KIND_MESSAGE,
    });
  }

  if (code === CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.invalidExecutedAt) {
    return actionErrorState({
      amountError: null,
      focusField: 'executedAt',
      message: INVALID_EXECUTED_AT_MESSAGE,
    });
  }

  if (code === CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.futureExecutedAt) {
    return actionErrorState({
      amountError: null,
      focusField: 'executedAt',
      message: FUTURE_EXECUTED_AT_MESSAGE,
    });
  }

  if (code === CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.invalidPositionId) {
    return actionErrorState({
      amountError: null,
      focusField: 'positionId',
      message: SELECT_POSITION_MESSAGE,
    });
  }

  if (code === CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.invalidAmount) {
    return actionErrorState({
      amountError: INVALID_AMOUNT_MESSAGE,
      focusField: 'amount',
      message: INVALID_AMOUNT_MESSAGE,
    });
  }

  if (code === CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.invalidQuantity) {
    return actionErrorState({
      amountError: null,
      focusField: 'quantity',
      message: INVALID_QUANTITY_MESSAGE,
    });
  }

  if (code === CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.invalidUnitPrice) {
    return actionErrorState({
      amountError: null,
      focusField: 'unitPrice',
      message: INVALID_UNIT_PRICE_MESSAGE,
    });
  }

  if (code === CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.invalidFeeAmount) {
    return actionErrorState({
      amountError: null,
      focusField: 'feeAmount',
      message: INVALID_FEE_AMOUNT_MESSAGE,
    });
  }

  return actionErrorState({
    amountError: null,
    focusField: null,
    message: `La note dépasse ${MAX_PORTFOLIO_TRANSACTION_DESCRIPTION_LENGTH} caractères`,
  });
}

/**
 * Maps transaction-service failures to one UI-focused form state.
 */
function getPortfolioTransactionServiceErrorState(
  code: (typeof CREATE_PORTFOLIO_TRANSACTION_ERRORS)[keyof typeof CREATE_PORTFOLIO_TRANSACTION_ERRORS],
): PortfolioTransactionFormState {
  if (code === CREATE_PORTFOLIO_TRANSACTION_ERRORS.accountNotFound) {
    return actionErrorState({
      amountError: null,
      focusField: null,
      message: ACCOUNT_NOT_FOUND_MESSAGE,
    });
  }

  if (code === CREATE_PORTFOLIO_TRANSACTION_ERRORS.positionNotFound) {
    return actionErrorState({
      amountError: null,
      focusField: 'positionId',
      message: POSITION_NOT_FOUND_MESSAGE,
    });
  }

  if (code === CREATE_PORTFOLIO_TRANSACTION_ERRORS.transactionNotFound) {
    return getTransactionNotFoundState();
  }

  if (code === CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidExecutedAt) {
    return actionErrorState({
      amountError: null,
      focusField: 'executedAt',
      message: INVALID_EXECUTED_AT_MESSAGE,
    });
  }

  if (code === CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidPositionId) {
    return actionErrorState({
      amountError: null,
      focusField: 'positionId',
      message: SELECT_POSITION_MESSAGE,
    });
  }

  if (code === CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidAmount) {
    return actionErrorState({
      amountError: INVALID_AMOUNT_MESSAGE,
      focusField: 'amount',
      message: INVALID_AMOUNT_MESSAGE,
    });
  }

  if (code === CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidQuantity) {
    return actionErrorState({
      amountError: null,
      focusField: 'quantity',
      message: INVALID_QUANTITY_MESSAGE,
    });
  }

  const positionOpeningState = getPositionOpeningServiceErrorState(code);

  if (positionOpeningState) {
    return positionOpeningState;
  }

  if (code === CREATE_PORTFOLIO_TRANSACTION_ERRORS.sellExceedsHolding) {
    return actionErrorState({
      amountError: null,
      focusField: 'quantity',
      message: LEDGER_INTEGRITY_MESSAGE,
    });
  }

  if (code === CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidUnitPrice) {
    return actionErrorState({
      amountError: null,
      focusField: 'unitPrice',
      message: INVALID_UNIT_PRICE_MESSAGE,
    });
  }

  if (code === CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidFeeAmount) {
    return actionErrorState({
      amountError: null,
      focusField: 'feeAmount',
      message: INVALID_FEE_AMOUNT_MESSAGE,
    });
  }

  return actionErrorState({
    amountError: null,
    focusField: null,
    message: INVALID_TRANSACTION_KIND_MESSAGE,
  });
}

function getPositionOpeningServiceErrorState(
  code: (typeof CREATE_PORTFOLIO_TRANSACTION_ERRORS)[keyof typeof CREATE_PORTFOLIO_TRANSACTION_ERRORS],
) {
  if (code === CREATE_PORTFOLIO_TRANSACTION_ERRORS.duplicatePositionOpening) {
    return actionErrorState({
      amountError: null,
      focusField: 'executedAt',
      message: DUPLICATE_POSITION_OPENING_MESSAGE,
    });
  }

  if (
    code === CREATE_PORTFOLIO_TRANSACTION_ERRORS.positionOpeningAfterHistory
  ) {
    return actionErrorState({
      amountError: null,
      focusField: 'executedAt',
      message: POSITION_OPENING_AFTER_HISTORY_MESSAGE,
    });
  }

  return null;
}

/**
 * Returns the generic not-found state used when one edit or delete target no
 * longer belongs to the current account.
 */
function getTransactionNotFoundState(): PortfolioTransactionFormState {
  return actionErrorState({
    amountError: null,
    focusField: null,
    message: TRANSACTION_NOT_FOUND_MESSAGE,
  });
}

function getPortfolioTransactionRateLimitErrorState(
  message: string,
): PortfolioTransactionFormState {
  return actionErrorState({
    amountError: null,
    focusField: null,
    message,
  });
}

function getPortfolioTransactionQuotaErrorState(
  message: string,
): PortfolioTransactionFormState {
  return actionErrorState({
    amountError: null,
    focusField: null,
    message,
  });
}

function getTransactionBeforeAccountOpenedState(): PortfolioTransactionFormState {
  return actionErrorState({
    amountError: null,
    focusField: 'executedAt',
    message: TRANSACTION_BEFORE_ACCOUNT_OPENED_MESSAGE,
  });
}
