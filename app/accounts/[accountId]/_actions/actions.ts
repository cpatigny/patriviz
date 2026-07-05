'use server';

/**
 * @fileoverview Server actions for creating, updating, and deleting portfolio
 * positions inside one investment account.
 */

import { requireCurrentProfile } from '@/lib/auth/profile-runtime';
import { invalidatePortfolioCachesForAccount } from '@/lib/cache/portfolio-cache-invalidation';
import {
  actionErrorState,
  actionSuccessState,
} from '@/lib/actions/action-state';
import {
  assertCanCreatePortfolioPositions,
  withBillingQuotaLock,
} from '@/lib/billing/billing-usage';
import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_POSITION_ASSET_TYPES,
} from '@/lib/constants/portfolio';
import { findPrismaPortfolioAccountByIdForProfile } from '@/lib/portfolio/portfolio-account-repository';
import {
  PORTFOLIO_ANALYTICS_REBUILD_REASONS,
  recomputePortfolioAnalyticsForTouchedAccounts,
} from '@/lib/portfolio/portfolio-analytics-aggregate-rebuild';
import {
  archivePrismaPortfolioPosition,
  countPrismaPortfolioTransactionsForPosition,
  countPrismaPortfolioValuationSnapshotsForPosition,
  createPrismaPortfolioPosition,
  deletePrismaPortfolioPosition,
  findPrismaArchivedPortfolioPositionByIdForProfileAndAccount,
  findPrismaPortfolioPositionByIdForProfileAndAccount,
  restorePrismaPortfolioPosition,
  updatePrismaPortfolioPosition,
} from '@/lib/portfolio/portfolio-position-repository';
import {
  ARCHIVE_PORTFOLIO_POSITION_ERRORS,
  CREATE_PORTFOLIO_POSITION_ERRORS,
  DELETE_PORTFOLIO_POSITION_ERRORS,
  UPDATE_PORTFOLIO_POSITION_ERRORS,
  archivePortfolioPosition,
  createPortfolioPosition,
  deletePortfolioPosition,
  restorePortfolioPosition,
  updatePortfolioPosition,
} from '@/lib/portfolio/portfolio-positions';
import {
  PORTFOLIO_POSITION_METADATA_FIELD_ERROR_LABELS,
  getRequiredPortfolioPositionMetadataFields,
} from '@/lib/portfolio/position-type-metadata';
import {
  CREATE_PORTFOLIO_POSITION_FORM_ERRORS,
  MAX_PORTFOLIO_POSITION_LABEL_LENGTH,
  MAX_PORTFOLIO_POSITION_SYMBOL_LENGTH,
  PORTFOLIO_POSITION_ISIN_LENGTH,
  UPDATE_PORTFOLIO_POSITION_FORM_ERRORS,
  parseCreatePortfolioPositionFormData,
  parseDeletePortfolioPositionFormData,
  parseUpdatePortfolioPositionFormData,
} from '@/lib/validation/portfolio';
import type {
  PortfolioAccountKind,
  PortfolioPositionAssetType,
  PortfolioPositionSummary,
} from '@/lib/types/portfolio';
import { enforceCurrentProfileRateLimit } from '@/lib/rate-limit/actions';
import { RATE_LIMIT_POLICY_NAMES } from '@/lib/rate-limit/policies';

export type PortfolioPositionFormState = {
  focusField: 'isin' | 'label' | null;
  labelError: string | null;
  message: string | null;
  position?: PortfolioPositionSummary | undefined;
  status: 'error' | 'idle' | 'success';
};

export type DeletePortfolioPositionState = {
  deletedPositionId?: string | undefined;
  message: string | null;
  status: 'error' | 'idle' | 'success';
};

export type ArchivePortfolioPositionState = {
  message: string | null;
  position?: PortfolioPositionSummary | undefined;
  status: 'error' | 'idle' | 'success';
};

/**
 * Creates one position shell for the current authenticated profile inside the
 * targeted investment account.
 *
 * @param _previousState Previous form state returned by the server action
 * reducer contract.
 * @param formData Raw browser form payload submitted by the create-position
 * dialog.
 * @returns The next form state, including field focus hints and a user-facing
 * success or error message.
 */
export async function createPortfolioPositionAction(
  _previousState: PortfolioPositionFormState,
  formData: FormData,
): Promise<PortfolioPositionFormState> {
  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const rateLimit = await enforceCurrentProfileRateLimit({
    action: 'createPortfolioPositionAction',
    currentProfile,
    policyName: RATE_LIMIT_POLICY_NAMES.mutationDefault,
    scope: readActionScope(formData, 'accountId'),
  });

  if (!rateLimit.ok) {
    return getPortfolioPositionRateLimitErrorState(rateLimit.message);
  }

  const parsedFormData = parseCreatePortfolioPositionFormData(formData);

  if (!parsedFormData.ok) {
    return getCreatePortfolioPositionFormErrorState(
      parsedFormData.code,
      formData,
    );
  }

  const result = await withBillingQuotaLock(
    currentProfile.profile.id,
    async () => {
      const quota = await assertCanCreatePortfolioPositions(
        currentProfile.profile.id,
        1,
      );

      if (!quota.ok) {
        return quota;
      }

      return createPortfolioPosition(
        findPrismaPortfolioAccountByIdForProfileForActions,
        createPrismaPortfolioPosition,
        {
          profileId: currentProfile.profile.id,
          ...parsedFormData.data,
        },
      );
    },
  );

  if (!result.ok && 'message' in result) {
    return actionErrorState({
      focusField: null,
      labelError: null,
      message: result.message,
    });
  }

  if (!result.ok) {
    return getCreatePortfolioPositionServiceErrorState(result.code, formData);
  }

  await recomputePortfolioAnalyticsAfterPositionMutation(
    currentProfile.profile.id,
    parsedFormData.data.accountId,
  );
  await invalidatePortfolioCachesForAccount({
    accountId: parsedFormData.data.accountId,
    profile: currentProfile.profile,
  });

  return actionSuccessState({
    focusField: null,
    labelError: null,
    message: `${getPositionCreatedSubjectLabel(
      result.position.assetType,
    )} ajouté : ${result.position.label}.`,
    position: result.position,
  });
}

/**
 * Updates one existing position shell owned by the current authenticated
 * profile.
 *
 * @param _previousState Previous form state returned by the server action
 * reducer contract.
 * @param formData Raw browser form payload submitted by the edit-position
 * dialog.
 * @returns The next form state, including field focus hints and a user-facing
 * success or error message.
 */
export async function updatePortfolioPositionAction(
  _previousState: PortfolioPositionFormState,
  formData: FormData,
): Promise<PortfolioPositionFormState> {
  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const rateLimit = await enforceCurrentProfileRateLimit({
    action: 'updatePortfolioPositionAction',
    currentProfile,
    policyName: RATE_LIMIT_POLICY_NAMES.mutationDefault,
    scope: readActionScope(formData, 'positionId'),
  });

  if (!rateLimit.ok) {
    return getPortfolioPositionRateLimitErrorState(rateLimit.message);
  }

  const parsedFormData = parseUpdatePortfolioPositionFormData(formData);

  if (!parsedFormData.ok) {
    return getUpdatePortfolioPositionFormErrorState(
      parsedFormData.code,
      formData,
    );
  }

  const result = await updatePortfolioPosition(
    findPrismaPortfolioPositionByIdForProfileAndAccount,
    countPrismaPortfolioTransactionsForPosition,
    countPrismaPortfolioValuationSnapshotsForPosition,
    updatePrismaPortfolioPosition,
    {
      profileId: currentProfile.profile.id,
      ...parsedFormData.data,
    },
  );

  if (!result.ok) {
    return getUpdatePortfolioPositionServiceErrorState(result.code, formData);
  }

  await recomputePortfolioAnalyticsAfterPositionMutation(
    currentProfile.profile.id,
    parsedFormData.data.accountId,
  );
  await invalidatePortfolioCachesForAccount({
    accountId: parsedFormData.data.accountId,
    profile: currentProfile.profile,
  });

  return actionSuccessState({
    focusField: null,
    labelError: null,
    message: `Support mis à jour : ${result.position.label}.`,
    position: result.position,
  });
}

/**
 * Deletes one position shell when it belongs to the current profile and still
 * has no linked transaction history.
 *
 * @param _previousState Previous confirmation state returned by the server
 * action reducer contract.
 * @param formData Raw browser form payload submitted by the delete-position
 * dialog.
 * @returns The next confirmation state with a success or error message.
 */
export async function deletePortfolioPositionAction(
  _previousState: DeletePortfolioPositionState,
  formData: FormData,
): Promise<DeletePortfolioPositionState> {
  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const rateLimit = await enforceCurrentProfileRateLimit({
    action: 'deletePortfolioPositionAction',
    currentProfile,
    policyName: RATE_LIMIT_POLICY_NAMES.sensitiveMutation,
    scope: readActionScope(formData, 'positionId'),
  });

  if (!rateLimit.ok) {
    return actionErrorState({
      message: rateLimit.message,
    });
  }

  const parsedFormData = parseDeletePortfolioPositionFormData(formData);

  if (!parsedFormData.ok) {
    return actionErrorState({
      message: 'Le support ciblé est invalide',
    });
  }

  const result = await deletePortfolioPosition(
    findPrismaPortfolioPositionByIdForProfileAndAccount,
    countPrismaPortfolioTransactionsForPosition,
    countPrismaPortfolioValuationSnapshotsForPosition,
    deletePrismaPortfolioPosition,
    {
      profileId: currentProfile.profile.id,
      ...parsedFormData.data,
    },
  );

  if (!result.ok) {
    return actionErrorState({
      message:
        result.code === DELETE_PORTFOLIO_POSITION_ERRORS.linkedHistoryExists
          ? 'Supprimez d’abord l’historique lié à ce support'
          : result.code ===
              DELETE_PORTFOLIO_POSITION_ERRORS.singleBalancePositionLocked
            ? 'Le solde de ce compte ne peut pas être supprimé séparément. Supprimez le compte archivé si vous ne voulez plus le suivre.'
            : 'Ce support est introuvable',
    });
  }

  await recomputePortfolioAnalyticsAfterPositionMutation(
    currentProfile.profile.id,
    parsedFormData.data.accountId,
  );
  await invalidatePortfolioCachesForAccount({
    accountId: parsedFormData.data.accountId,
    profile: currentProfile.profile,
  });

  return actionSuccessState({
    deletedPositionId: parsedFormData.data.positionId,
    message: 'Support supprimé',
  });
}

/**
 * Archives one position while preserving linked transactions and valuations.
 *
 * @param _previousState Previous confirmation state returned by the server
 * action reducer contract.
 * @param formData Raw browser form payload submitted by the archive-position
 * dialog.
 * @returns The next confirmation state with the archived position.
 */
export async function archivePortfolioPositionAction(
  _previousState: ArchivePortfolioPositionState,
  formData: FormData,
): Promise<ArchivePortfolioPositionState> {
  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const rateLimit = await enforceCurrentProfileRateLimit({
    action: 'archivePortfolioPositionAction',
    currentProfile,
    policyName: RATE_LIMIT_POLICY_NAMES.mutationDefault,
    scope: readActionScope(formData, 'positionId'),
  });

  if (!rateLimit.ok) {
    return actionErrorState({
      message: rateLimit.message,
    });
  }

  const parsedFormData = parseDeletePortfolioPositionFormData(formData);

  if (!parsedFormData.ok) {
    return actionErrorState({
      message: 'Le support ciblé est invalide',
    });
  }

  const result = await archivePortfolioPosition(
    findPrismaPortfolioPositionByIdForProfileAndAccount,
    archivePrismaPortfolioPosition,
    {
      profileId: currentProfile.profile.id,
      ...parsedFormData.data,
    },
  );

  if (result.ok) {
    await recomputePortfolioAnalyticsAfterPositionMutation(
      currentProfile.profile.id,
      parsedFormData.data.accountId,
    );
    await invalidatePortfolioCachesForAccount({
      accountId: parsedFormData.data.accountId,
      profile: currentProfile.profile,
    });
  }

  return getPortfolioPositionArchiveActionState(result, 'archivé');
}

/**
 * Restores one archived position to the followed positions list.
 *
 * @param _previousState Previous confirmation state returned by the server
 * action reducer contract.
 * @param formData Raw browser form payload submitted by the restore-position
 * form.
 * @returns The next confirmation state with the restored position.
 */
export async function restorePortfolioPositionAction(
  _previousState: ArchivePortfolioPositionState,
  formData: FormData,
): Promise<ArchivePortfolioPositionState> {
  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const rateLimit = await enforceCurrentProfileRateLimit({
    action: 'restorePortfolioPositionAction',
    currentProfile,
    policyName: RATE_LIMIT_POLICY_NAMES.mutationDefault,
    scope: readActionScope(formData, 'positionId'),
  });

  if (!rateLimit.ok) {
    return actionErrorState({
      message: rateLimit.message,
    });
  }

  const parsedFormData = parseDeletePortfolioPositionFormData(formData);

  if (!parsedFormData.ok) {
    return actionErrorState({
      message: 'Le support ciblé est invalide',
    });
  }

  const result = await restorePortfolioPosition(
    findPrismaArchivedPortfolioPositionByIdForProfileAndAccount,
    restorePrismaPortfolioPosition,
    {
      profileId: currentProfile.profile.id,
      ...parsedFormData.data,
    },
  );

  if (result.ok) {
    await recomputePortfolioAnalyticsAfterPositionMutation(
      currentProfile.profile.id,
      parsedFormData.data.accountId,
    );
    await invalidatePortfolioCachesForAccount({
      accountId: parsedFormData.data.accountId,
      profile: currentProfile.profile,
    });
  }

  return getPortfolioPositionArchiveActionState(result, 'restauré');
}

function readActionScope(formData: FormData, key: string) {
  return formData.get(key)?.toString().trim() || undefined;
}

async function recomputePortfolioAnalyticsAfterPositionMutation(
  profileId: string,
  accountId: string,
) {
  await recomputePortfolioAnalyticsForTouchedAccounts({
    accountIds: [accountId],
    profileId,
    reason: PORTFOLIO_ANALYTICS_REBUILD_REASONS.mutation,
  });
}

function getPortfolioPositionRateLimitErrorState(
  message: string,
): PortfolioPositionFormState {
  return actionErrorState({
    focusField: null,
    labelError: null,
    message,
  });
}

/**
 * Narrows one accessible account lookup to the minimal shape expected by the
 * position service.
 */
async function findPrismaPortfolioAccountByIdForProfileForActions(
  profileId: string,
  accountId: string,
) {
  const account = await findPrismaPortfolioAccountByIdForProfile(
    profileId,
    accountId,
  );

  if (!account) {
    return null;
  }

  return { id: account.id, kind: account.kind };
}

/**
 * Maps position-creation parser failures to one UI-focused form state.
 */
function getCreatePortfolioPositionFormErrorState(
  code: (typeof CREATE_PORTFOLIO_POSITION_FORM_ERRORS)[keyof typeof CREATE_PORTFOLIO_POSITION_FORM_ERRORS],
  formData?: FormData,
): PortfolioPositionFormState {
  if (code === CREATE_PORTFOLIO_POSITION_FORM_ERRORS.labelTooLong) {
    return actionErrorState({
      focusField: 'label',
      labelError: `Le nom du support dépasse ${MAX_PORTFOLIO_POSITION_LABEL_LENGTH} caractères`,
      message: `Le nom du support dépasse ${MAX_PORTFOLIO_POSITION_LABEL_LENGTH} caractères`,
    });
  }

  if (code === CREATE_PORTFOLIO_POSITION_FORM_ERRORS.invalidAssetType) {
    return actionErrorState({
      focusField: null,
      labelError: null,
      message: 'Le type de support est invalide',
    });
  }

  if (code === CREATE_PORTFOLIO_POSITION_FORM_ERRORS.symbolTooLong) {
    return actionErrorState({
      focusField: null,
      labelError: null,
      message: `Le symbole dépasse ${MAX_PORTFOLIO_POSITION_SYMBOL_LENGTH} caractères`,
    });
  }

  if (code === CREATE_PORTFOLIO_POSITION_FORM_ERRORS.invalidIsin) {
    return actionErrorState({
      focusField: 'isin',
      labelError: null,
      message: `L’ISIN doit contenir ${PORTFOLIO_POSITION_ISIN_LENGTH} caractères au format valide`,
    });
  }

  if (code === CREATE_PORTFOLIO_POSITION_FORM_ERRORS.invalidMetadata) {
    return actionErrorState({
      focusField: null,
      labelError: null,
      message: getInvalidMetadataMessage(formData),
    });
  }

  if (code === CREATE_PORTFOLIO_POSITION_FORM_ERRORS.invalidAccountId) {
    return actionErrorState({
      focusField: null,
      labelError: null,
      message: 'Le support ciblé est invalide',
    });
  }

  return actionErrorState({
    focusField: 'label',
    labelError: 'Le nom du support est requis',
    message: 'Le nom du support est requis',
  });
}

/**
 * Maps position-update parser failures to one UI-focused form state.
 */
function getUpdatePortfolioPositionFormErrorState(
  code: (typeof UPDATE_PORTFOLIO_POSITION_FORM_ERRORS)[keyof typeof UPDATE_PORTFOLIO_POSITION_FORM_ERRORS],
  formData?: FormData,
): PortfolioPositionFormState {
  if (code === UPDATE_PORTFOLIO_POSITION_FORM_ERRORS.labelTooLong) {
    return actionErrorState({
      focusField: 'label',
      labelError: `Le nom du support dépasse ${MAX_PORTFOLIO_POSITION_LABEL_LENGTH} caractères`,
      message: `Le nom du support dépasse ${MAX_PORTFOLIO_POSITION_LABEL_LENGTH} caractères`,
    });
  }

  if (code === UPDATE_PORTFOLIO_POSITION_FORM_ERRORS.invalidAssetType) {
    return actionErrorState({
      focusField: null,
      labelError: null,
      message: 'Le type de support est invalide',
    });
  }

  if (code === UPDATE_PORTFOLIO_POSITION_FORM_ERRORS.symbolTooLong) {
    return actionErrorState({
      focusField: null,
      labelError: null,
      message: `Le symbole dépasse ${MAX_PORTFOLIO_POSITION_SYMBOL_LENGTH} caractères`,
    });
  }

  if (code === UPDATE_PORTFOLIO_POSITION_FORM_ERRORS.invalidIsin) {
    return actionErrorState({
      focusField: 'isin',
      labelError: null,
      message: `L’ISIN doit contenir ${PORTFOLIO_POSITION_ISIN_LENGTH} caractères au format valide`,
    });
  }

  if (code === UPDATE_PORTFOLIO_POSITION_FORM_ERRORS.invalidMetadata) {
    return actionErrorState({
      focusField: null,
      labelError: null,
      message: getInvalidMetadataMessage(formData),
    });
  }

  if (
    code === UPDATE_PORTFOLIO_POSITION_FORM_ERRORS.invalidAccountId ||
    code === UPDATE_PORTFOLIO_POSITION_FORM_ERRORS.invalidPositionId
  ) {
    return actionErrorState({
      focusField: null,
      labelError: null,
      message: 'Le support ciblé est invalide',
    });
  }

  return actionErrorState({
    focusField: 'label',
    labelError: 'Le nom du support est requis',
    message: 'Le nom du support est requis',
  });
}

/**
 * Builds an actionable metadata validation message from the submitted type.
 *
 * @param formData Raw payload that failed position metadata validation.
 * @returns A field-specific message when required fields are missing, otherwise
 * a generic format correction message.
 */
function getInvalidMetadataMessage(
  formData?: FormData,
  accountKind?: PortfolioAccountKind,
) {
  const assetType = formData?.get('assetType');
  const missingFields =
    typeof assetType === 'string'
      ? getRequiredPortfolioPositionMetadataFields(assetType, accountKind)
          .filter((field) => !String(formData?.get(field) ?? '').trim())
          .map((field) => PORTFOLIO_POSITION_METADATA_FIELD_ERROR_LABELS[field])
      : [];

  if (missingFields.length > 0) {
    return `Renseignez les champs requis pour ce type de support : ${missingFields.join(', ')}.`;
  }

  return 'Corrigez les informations spécifiques à ce type de support : montants positifs, pourcentage entre 0 et 100, dates et textes au format attendu.';
}

function getServiceInvalidMetadataMessage(formData?: FormData) {
  const assetType = formData?.get('assetType');
  const accountKind =
    assetType === PORTFOLIO_POSITION_ASSET_TYPES.scpi
      ? PORTFOLIO_ACCOUNT_KINDS.brokerage
      : undefined;

  return getInvalidMetadataMessage(formData, accountKind);
}

function getPositionCreatedSubjectLabel(assetType: PortfolioPositionAssetType) {
  return assetType === PORTFOLIO_POSITION_ASSET_TYPES.crypto
    ? 'Actif'
    : 'Support';
}

/**
 * Maps position-creation service failures to one UI-focused form state.
 */
function getCreatePortfolioPositionServiceErrorState(
  code: (typeof CREATE_PORTFOLIO_POSITION_ERRORS)[keyof typeof CREATE_PORTFOLIO_POSITION_ERRORS],
  formData?: FormData,
): PortfolioPositionFormState {
  if (code === CREATE_PORTFOLIO_POSITION_ERRORS.duplicateIsin) {
    return getDuplicateIsinErrorState();
  }

  if (code === CREATE_PORTFOLIO_POSITION_ERRORS.invalidMetadata) {
    return actionErrorState({
      focusField: null,
      labelError: null,
      message: getServiceInvalidMetadataMessage(formData),
    });
  }

  if (code === CREATE_PORTFOLIO_POSITION_ERRORS.accountNotFound) {
    return actionErrorState({
      focusField: null,
      labelError: null,
      message: "Ce compte d'investissement est introuvable",
    });
  }

  if (code === CREATE_PORTFOLIO_POSITION_ERRORS.assetTypeNotAllowedForAccount) {
    return actionErrorState({
      focusField: null,
      labelError: null,
      message: 'Ce type de support n’est pas disponible pour ce type de compte',
    });
  }

  if (
    code === CREATE_PORTFOLIO_POSITION_ERRORS.singleBalancePositionAlreadyExists
  ) {
    return actionErrorState({
      focusField: null,
      labelError: null,
      message:
        'Ce type de compte suit un solde unique. Ajoutez des mouvements ou des valorisations sur le solde existant.',
    });
  }

  return actionErrorState({
    focusField: 'label',
    labelError: 'Le nom du support est requis',
    message: 'Le nom du support est requis',
  });
}

/**
 * Maps position-update service failures to one UI-focused form state.
 */
function getUpdatePortfolioPositionServiceErrorState(
  code: (typeof UPDATE_PORTFOLIO_POSITION_ERRORS)[keyof typeof UPDATE_PORTFOLIO_POSITION_ERRORS],
  formData?: FormData,
): PortfolioPositionFormState {
  if (code === UPDATE_PORTFOLIO_POSITION_ERRORS.duplicateIsin) {
    return getDuplicateIsinErrorState();
  }

  if (code === UPDATE_PORTFOLIO_POSITION_ERRORS.invalidMetadata) {
    return actionErrorState({
      focusField: null,
      labelError: null,
      message: getServiceInvalidMetadataMessage(formData),
    });
  }

  if (code === UPDATE_PORTFOLIO_POSITION_ERRORS.assetTypeLocked) {
    return actionErrorState({
      focusField: null,
      labelError: null,
      message:
        'Le type ne peut plus être modifié après ajout d’un historique. Créez un nouveau support si le support doit changer de nature.',
    });
  }

  if (code === UPDATE_PORTFOLIO_POSITION_ERRORS.assetTypeNotAllowedForAccount) {
    return actionErrorState({
      focusField: null,
      labelError: null,
      message: 'Ce type de support n’est pas disponible pour ce type de compte',
    });
  }

  if (code === UPDATE_PORTFOLIO_POSITION_ERRORS.positionNotFound) {
    return actionErrorState({
      focusField: null,
      labelError: null,
      message: 'Ce support est introuvable',
    });
  }

  return actionErrorState({
    focusField: 'label',
    labelError: 'Le nom du support est requis',
    message: 'Le nom du support est requis',
  });
}

function getDuplicateIsinErrorState(): PortfolioPositionFormState {
  return actionErrorState({
    focusField: 'isin',
    labelError: null,
    message: 'Cet ISIN est déjà utilisé par un autre support de ce compte',
  });
}

function getPortfolioPositionArchiveActionState(
  result:
    | Awaited<ReturnType<typeof archivePortfolioPosition>>
    | Awaited<ReturnType<typeof restorePortfolioPosition>>,
  label: 'archivé' | 'restauré',
): ArchivePortfolioPositionState {
  if (!result.ok) {
    return actionErrorState({
      message:
        result.code ===
        ARCHIVE_PORTFOLIO_POSITION_ERRORS.singleBalancePositionLocked
          ? 'Le solde de ce compte ne peut pas être archivé séparément. Archivez le compte si vous ne voulez plus le suivre.'
          : 'Ce support est introuvable',
    });
  }

  return actionSuccessState({
    message: `Support ${label} : ${result.position.label}.`,
    position: result.position,
  });
}
