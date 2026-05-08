'use server';

/**
 * @fileoverview Server actions for creating, updating, and deleting portfolio
 * positions inside one investment account.
 */

import { requireCurrentProfile } from '@/lib/auth/profile-runtime';
import { findPrismaPortfolioAccountByIdForProfile } from '@/lib/portfolio/portfolio-account-repository';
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
  getRequiredPortfolioPositionMetadataFields,
  type PortfolioPositionMetadataField,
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
import type { PortfolioPositionSummary } from '@/lib/types/portfolio';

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
  const currentProfile = await requireCurrentProfile();
  const parsedFormData = parseCreatePortfolioPositionFormData(formData);

  if (!parsedFormData.ok) {
    return getCreatePortfolioPositionFormErrorState(
      parsedFormData.code,
      formData,
    );
  }

  const result = await createPortfolioPosition(
    findPrismaPortfolioAccountByIdForProfileForActions,
    createPrismaPortfolioPosition,
    {
      profileId: currentProfile.profile.id,
      accountId: parsedFormData.data.accountId,
      label: parsedFormData.data.label,
      assetType: parsedFormData.data.assetType,
      symbol: parsedFormData.data.symbol,
      isin: parsedFormData.data.isin,
      bondCouponRate: parsedFormData.data.bondCouponRate,
      bondIssuer: parsedFormData.data.bondIssuer,
      bondMaturityDate: parsedFormData.data.bondMaturityDate,
      bondNominalValue: parsedFormData.data.bondNominalValue,
      cryptoCustody: parsedFormData.data.cryptoCustody,
      cryptoNetwork: parsedFormData.data.cryptoNetwork,
      fundProvider: parsedFormData.data.fundProvider,
      fundShareClass: parsedFormData.data.fundShareClass,
      scpiSharePrice: parsedFormData.data.scpiSharePrice,
      scpiWithdrawalPrice: parsedFormData.data.scpiWithdrawalPrice,
    },
  );

  if (!result.ok) {
    return getCreatePortfolioPositionServiceErrorState(result.code);
  }

  return {
    focusField: null,
    labelError: null,
    message: `Position ajoutée : ${result.position.label}.`,
    position: result.position,
    status: 'success',
  };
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
  const currentProfile = await requireCurrentProfile();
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
      accountId: parsedFormData.data.accountId,
      positionId: parsedFormData.data.positionId,
      label: parsedFormData.data.label,
      assetType: parsedFormData.data.assetType,
      symbol: parsedFormData.data.symbol,
      isin: parsedFormData.data.isin,
      bondCouponRate: parsedFormData.data.bondCouponRate,
      bondIssuer: parsedFormData.data.bondIssuer,
      bondMaturityDate: parsedFormData.data.bondMaturityDate,
      bondNominalValue: parsedFormData.data.bondNominalValue,
      cryptoCustody: parsedFormData.data.cryptoCustody,
      cryptoNetwork: parsedFormData.data.cryptoNetwork,
      fundProvider: parsedFormData.data.fundProvider,
      fundShareClass: parsedFormData.data.fundShareClass,
      scpiSharePrice: parsedFormData.data.scpiSharePrice,
      scpiWithdrawalPrice: parsedFormData.data.scpiWithdrawalPrice,
    },
  );

  if (!result.ok) {
    return getUpdatePortfolioPositionServiceErrorState(result.code);
  }

  return {
    focusField: null,
    labelError: null,
    message: `Position mise à jour : ${result.position.label}.`,
    position: result.position,
    status: 'success',
  };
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
  const currentProfile = await requireCurrentProfile();
  const parsedFormData = parseDeletePortfolioPositionFormData(formData);

  if (!parsedFormData.ok) {
    return {
      message: 'La position ciblée est invalide',
      status: 'error',
    };
  }

  const result = await deletePortfolioPosition(
    findPrismaPortfolioPositionByIdForProfileAndAccount,
    countPrismaPortfolioTransactionsForPosition,
    countPrismaPortfolioValuationSnapshotsForPosition,
    deletePrismaPortfolioPosition,
    {
      profileId: currentProfile.profile.id,
      accountId: parsedFormData.data.accountId,
      positionId: parsedFormData.data.positionId,
    },
  );

  if (!result.ok) {
    return {
      message:
        result.code === DELETE_PORTFOLIO_POSITION_ERRORS.linkedHistoryExists
          ? 'Supprimez d’abord l’historique lié à cette position'
          : 'Cette position est introuvable',
      status: 'error',
    };
  }

  return {
    deletedPositionId: parsedFormData.data.positionId,
    message: 'Position supprimée',
    status: 'success',
  };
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
  const currentProfile = await requireCurrentProfile();
  const parsedFormData = parseDeletePortfolioPositionFormData(formData);

  if (!parsedFormData.ok) {
    return {
      message: 'La position ciblée est invalide',
      status: 'error',
    };
  }

  const result = await archivePortfolioPosition(
    findPrismaPortfolioPositionByIdForProfileAndAccount,
    archivePrismaPortfolioPosition,
    {
      profileId: currentProfile.profile.id,
      accountId: parsedFormData.data.accountId,
      positionId: parsedFormData.data.positionId,
    },
  );

  return getPortfolioPositionArchiveActionState(result, 'archivée');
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
  const currentProfile = await requireCurrentProfile();
  const parsedFormData = parseDeletePortfolioPositionFormData(formData);

  if (!parsedFormData.ok) {
    return {
      message: 'La position ciblée est invalide',
      status: 'error',
    };
  }

  const result = await restorePortfolioPosition(
    findPrismaArchivedPortfolioPositionByIdForProfileAndAccount,
    restorePrismaPortfolioPosition,
    {
      profileId: currentProfile.profile.id,
      accountId: parsedFormData.data.accountId,
      positionId: parsedFormData.data.positionId,
    },
  );

  return getPortfolioPositionArchiveActionState(result, 'restaurée');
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

  return { id: account.id };
}

/**
 * Maps position-creation parser failures to one UI-focused form state.
 */
function getCreatePortfolioPositionFormErrorState(
  code: (typeof CREATE_PORTFOLIO_POSITION_FORM_ERRORS)[keyof typeof CREATE_PORTFOLIO_POSITION_FORM_ERRORS],
  formData?: FormData,
): PortfolioPositionFormState {
  if (code === CREATE_PORTFOLIO_POSITION_FORM_ERRORS.labelTooLong) {
    return {
      focusField: 'label',
      labelError: `Le nom de la position dépasse ${MAX_PORTFOLIO_POSITION_LABEL_LENGTH} caractères`,
      message: `Le nom de la position dépasse ${MAX_PORTFOLIO_POSITION_LABEL_LENGTH} caractères`,
      status: 'error',
    };
  }

  if (code === CREATE_PORTFOLIO_POSITION_FORM_ERRORS.invalidAssetType) {
    return {
      focusField: null,
      labelError: null,
      message: 'Le type de position est invalide',
      status: 'error',
    };
  }

  if (code === CREATE_PORTFOLIO_POSITION_FORM_ERRORS.symbolTooLong) {
    return {
      focusField: null,
      labelError: null,
      message: `Le symbole dépasse ${MAX_PORTFOLIO_POSITION_SYMBOL_LENGTH} caractères`,
      status: 'error',
    };
  }

  if (code === CREATE_PORTFOLIO_POSITION_FORM_ERRORS.invalidIsin) {
    return {
      focusField: 'isin',
      labelError: null,
      message: `L’ISIN doit contenir ${PORTFOLIO_POSITION_ISIN_LENGTH} caractères au format valide`,
      status: 'error',
    };
  }

  if (code === CREATE_PORTFOLIO_POSITION_FORM_ERRORS.invalidMetadata) {
    return {
      focusField: null,
      labelError: null,
      message: getInvalidMetadataMessage(formData),
      status: 'error',
    };
  }

  if (code === CREATE_PORTFOLIO_POSITION_FORM_ERRORS.invalidAccountId) {
    return {
      focusField: null,
      labelError: null,
      message: 'La position ciblée est invalide',
      status: 'error',
    };
  }

  return {
    focusField: 'label',
    labelError: 'Le nom de la position est requis',
    message: 'Le nom de la position est requis',
    status: 'error',
  };
}

/**
 * Maps position-update parser failures to one UI-focused form state.
 */
function getUpdatePortfolioPositionFormErrorState(
  code: (typeof UPDATE_PORTFOLIO_POSITION_FORM_ERRORS)[keyof typeof UPDATE_PORTFOLIO_POSITION_FORM_ERRORS],
  formData?: FormData,
): PortfolioPositionFormState {
  if (code === UPDATE_PORTFOLIO_POSITION_FORM_ERRORS.labelTooLong) {
    return {
      focusField: 'label',
      labelError: `Le nom de la position dépasse ${MAX_PORTFOLIO_POSITION_LABEL_LENGTH} caractères`,
      message: `Le nom de la position dépasse ${MAX_PORTFOLIO_POSITION_LABEL_LENGTH} caractères`,
      status: 'error',
    };
  }

  if (code === UPDATE_PORTFOLIO_POSITION_FORM_ERRORS.invalidAssetType) {
    return {
      focusField: null,
      labelError: null,
      message: 'Le type de position est invalide',
      status: 'error',
    };
  }

  if (code === UPDATE_PORTFOLIO_POSITION_FORM_ERRORS.symbolTooLong) {
    return {
      focusField: null,
      labelError: null,
      message: `Le symbole dépasse ${MAX_PORTFOLIO_POSITION_SYMBOL_LENGTH} caractères`,
      status: 'error',
    };
  }

  if (code === UPDATE_PORTFOLIO_POSITION_FORM_ERRORS.invalidIsin) {
    return {
      focusField: 'isin',
      labelError: null,
      message: `L’ISIN doit contenir ${PORTFOLIO_POSITION_ISIN_LENGTH} caractères au format valide`,
      status: 'error',
    };
  }

  if (code === UPDATE_PORTFOLIO_POSITION_FORM_ERRORS.invalidMetadata) {
    return {
      focusField: null,
      labelError: null,
      message: getInvalidMetadataMessage(formData),
      status: 'error',
    };
  }

  if (
    code === UPDATE_PORTFOLIO_POSITION_FORM_ERRORS.invalidAccountId ||
    code === UPDATE_PORTFOLIO_POSITION_FORM_ERRORS.invalidPositionId
  ) {
    return {
      focusField: null,
      labelError: null,
      message: 'La position ciblée est invalide',
      status: 'error',
    };
  }

  return {
    focusField: 'label',
    labelError: 'Le nom de la position est requis',
    message: 'Le nom de la position est requis',
    status: 'error',
  };
}

const POSITION_METADATA_FIELD_LABELS: Record<
  PortfolioPositionMetadataField,
  string
> = {
  bondCouponRate: 'coupon annuel',
  bondIssuer: 'émetteur',
  bondMaturityDate: 'échéance',
  bondNominalValue: 'nominal',
  cryptoCustody: 'plateforme',
  cryptoNetwork: 'réseau',
  fundProvider: 'société de gestion',
  fundShareClass: 'classe / support',
  scpiSharePrice: 'prix de souscription',
  scpiWithdrawalPrice: 'prix de retrait',
};

/**
 * Builds an actionable metadata validation message from the submitted type.
 *
 * @param formData Raw payload that failed position metadata validation.
 * @returns A field-specific message when required fields are missing, otherwise
 * a generic format correction message.
 */
function getInvalidMetadataMessage(formData?: FormData) {
  const assetType = formData?.get('assetType');
  const missingFields =
    typeof assetType === 'string'
      ? getRequiredPortfolioPositionMetadataFields(assetType)
          .filter((field) => !String(formData?.get(field) ?? '').trim())
          .map((field) => POSITION_METADATA_FIELD_LABELS[field])
      : [];

  if (missingFields.length > 0) {
    return `Renseignez les champs requis pour ce type de position : ${missingFields.join(', ')}.`;
  }

  return 'Corrigez les informations spécifiques à ce type de position : montants positifs, pourcentage entre 0 et 100, dates et textes au format attendu.';
}

/**
 * Maps position-creation service failures to one UI-focused form state.
 */
function getCreatePortfolioPositionServiceErrorState(
  code: (typeof CREATE_PORTFOLIO_POSITION_ERRORS)[keyof typeof CREATE_PORTFOLIO_POSITION_ERRORS],
): PortfolioPositionFormState {
  if (code === CREATE_PORTFOLIO_POSITION_ERRORS.invalidMetadata) {
    return {
      focusField: null,
      labelError: null,
      message: getInvalidMetadataMessage(),
      status: 'error',
    };
  }

  if (code === CREATE_PORTFOLIO_POSITION_ERRORS.accountNotFound) {
    return {
      focusField: null,
      labelError: null,
      message: "Ce compte d'investissement est introuvable",
      status: 'error',
    };
  }

  return {
    focusField: 'label',
    labelError: 'Le nom de la position est requis',
    message: 'Le nom de la position est requis',
    status: 'error',
  };
}

/**
 * Maps position-update service failures to one UI-focused form state.
 */
function getUpdatePortfolioPositionServiceErrorState(
  code: (typeof UPDATE_PORTFOLIO_POSITION_ERRORS)[keyof typeof UPDATE_PORTFOLIO_POSITION_ERRORS],
): PortfolioPositionFormState {
  if (code === UPDATE_PORTFOLIO_POSITION_ERRORS.invalidMetadata) {
    return {
      focusField: null,
      labelError: null,
      message: getInvalidMetadataMessage(),
      status: 'error',
    };
  }

  if (code === UPDATE_PORTFOLIO_POSITION_ERRORS.assetTypeLocked) {
    return {
      focusField: null,
      labelError: null,
      message:
        'Le type ne peut plus être modifié après ajout d’un historique. Créez une nouvelle position si le support doit changer de nature.',
      status: 'error',
    };
  }

  if (code === UPDATE_PORTFOLIO_POSITION_ERRORS.positionNotFound) {
    return {
      focusField: null,
      labelError: null,
      message: 'Cette position est introuvable',
      status: 'error',
    };
  }

  return {
    focusField: 'label',
    labelError: 'Le nom de la position est requis',
    message: 'Le nom de la position est requis',
    status: 'error',
  };
}

function getPortfolioPositionArchiveActionState(
  result:
    | Awaited<ReturnType<typeof archivePortfolioPosition>>
    | Awaited<ReturnType<typeof restorePortfolioPosition>>,
  label: 'archivée' | 'restaurée',
): ArchivePortfolioPositionState {
  if (!result.ok) {
    return {
      message:
        result.code === ARCHIVE_PORTFOLIO_POSITION_ERRORS.positionNotFound
          ? 'Cette position est introuvable'
          : 'Cette position est introuvable',
      status: 'error',
    };
  }

  return {
    message: `Position ${label} : ${result.position.label}.`,
    position: result.position,
    status: 'success',
  };
}
