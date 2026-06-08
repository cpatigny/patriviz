'use server';

import { revalidatePath } from 'next/cache';

import {
  actionErrorState,
  actionSuccessState,
} from '@/lib/actions/action-state';
import { assertCanUseTaxImports } from '@/lib/billing/billing-usage';
import { requireCurrentProfile } from '@/lib/auth/profile-runtime';
import type { ProfileSummary } from '@/lib/auth/profile';
import { invalidatePortfolioCachesForAccount } from '@/lib/cache/portfolio-cache-invalidation';
import { APP_ROUTES, getAccountRoute } from '@/lib/constants/routes';
import {
  PORTFOLIO_ANALYTICS_REBUILD_REASONS,
  recomputePortfolioAnalyticsForTouchedAccounts,
} from '@/lib/portfolio/portfolio-analytics-aggregate-rebuild';
import {
  applyPortfolioTaxImportBatch,
  rejectPortfolioTaxImportBatch,
  rejectPortfolioTaxImportRow,
  stageBrokerageTaxImportCsv,
  stageCryptoTaxImportCsv,
  stageEmployeeSavingsTaxImportCsv,
  stageLifeInsuranceTaxImportCsv,
} from '@/lib/portfolio/tax/imports/portfolio-tax-imports';
import { getPortfolioTaxImportCsvLimitError } from '@/lib/portfolio/tax/imports/portfolio-tax-import-limits';
import { enforceCurrentProfileRateLimit } from '@/lib/rate-limit/actions';
import { RATE_LIMIT_POLICY_NAMES } from '@/lib/rate-limit/policies';

export type PortfolioTaxImportFormState = {
  message: string | null;
  status: 'error' | 'idle' | 'success';
};

const MIN_CSV_TEXT_LENGTH = 10;

function getCsvStagingValidationError({
  csvText,
  invalidMessage,
}: {
  csvText: string;
  invalidMessage: string;
}) {
  if (csvText.length < MIN_CSV_TEXT_LENGTH) {
    return invalidMessage;
  }

  return getPortfolioTaxImportCsvLimitError(csvText);
}

/**
 * Stages a crypto fiscal-history CSV for review on the current account.
 *
 * @param _previousState Previous form state returned by useActionState.
 * @param formData Raw browser form payload.
 * @returns Form state describing validation or staging result.
 */
export async function stageCryptoTaxImportCsvAction(
  _previousState: PortfolioTaxImportFormState,
  formData: FormData,
): Promise<PortfolioTaxImportFormState> {
  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const accountId = getRequiredFormString(formData, 'accountId');
  const rateLimit = await enforceCurrentProfileRateLimit({
    action: 'stageCryptoTaxImportCsvAction',
    currentProfile,
    policyName: RATE_LIMIT_POLICY_NAMES.importStage,
    scope: createTaxImportRateLimitScope(accountId, 'crypto'),
  });

  if (!rateLimit.ok) {
    return actionErrorState({ message: rateLimit.message });
  }

  const importAccess = await assertCanUseTaxImports(currentProfile.profile.id);

  if (!importAccess.ok) {
    return actionErrorState({ message: importAccess.message });
  }

  const csvText = getRequiredFormString(formData, 'csvText');
  const fileName = getOptionalFormString(formData, 'fileName');

  const csvValidationError = getCsvStagingValidationError({
    csvText,
    invalidMessage: 'Collez un CSV crypto valide avant de lancer l’import.',
  });

  if (!accountId || csvValidationError) {
    return actionErrorState({
      message: csvValidationError ?? 'Ce compte est introuvable.',
    });
  }

  const batch = await tryStageCryptoTaxImportCsv({
    fileName,
    portfolioAccountId: accountId,
    profileId: currentProfile.profile.id,
    text: csvText,
  });

  if (batch === 'INVALID_CSV') {
    return actionErrorState({
      message:
        'Le CSV crypto n’a pas pu être lu. Vérifiez les colonnes date, type, montant et frais.',
    });
  }

  if (!batch) {
    return actionErrorState({
      message: 'Ce compte est introuvable.',
    });
  }

  return actionSuccessState({
    message: `${batch.rowCount} ligne${batch.rowCount > 1 ? 's' : ''} importée${batch.rowCount > 1 ? 's' : ''} pour revue.`,
  });
}

/**
 * Stages a CTO fiscal-history CSV for review on the current account.
 *
 * @param _previousState Previous form state returned by useActionState.
 * @param formData Raw browser form payload.
 * @returns Form state describing validation or staging result.
 */
export async function stageBrokerageTaxImportCsvAction(
  _previousState: PortfolioTaxImportFormState,
  formData: FormData,
): Promise<PortfolioTaxImportFormState> {
  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const accountId = getRequiredFormString(formData, 'accountId');
  const rateLimit = await enforceCurrentProfileRateLimit({
    action: 'stageBrokerageTaxImportCsvAction',
    currentProfile,
    policyName: RATE_LIMIT_POLICY_NAMES.importStage,
    scope: createTaxImportRateLimitScope(accountId, 'brokerage'),
  });

  if (!rateLimit.ok) {
    return actionErrorState({ message: rateLimit.message });
  }

  const importAccess = await assertCanUseTaxImports(currentProfile.profile.id);

  if (!importAccess.ok) {
    return actionErrorState({ message: importAccess.message });
  }

  const csvText = getRequiredFormString(formData, 'csvText');
  const fileName = getOptionalFormString(formData, 'fileName');

  const csvValidationError = getCsvStagingValidationError({
    csvText,
    invalidMessage: 'Collez un CSV CTO valide avant de lancer l’import.',
  });

  if (!accountId || csvValidationError) {
    return actionErrorState({
      message: csvValidationError ?? 'Ce compte est introuvable.',
    });
  }

  const batch = await tryStageBrokerageTaxImportCsv({
    fileName,
    portfolioAccountId: accountId,
    profileId: currentProfile.profile.id,
    text: csvText,
  });

  if (batch === 'INVALID_CSV') {
    return actionErrorState({
      message:
        'Le CSV CTO n’a pas pu être lu. Vérifiez les colonnes date, type, montant, prix de revient et frais.',
    });
  }

  if (!batch) {
    return actionErrorState({
      message: 'Ce compte est introuvable.',
    });
  }

  return actionSuccessState({
    message: `${batch.rowCount} ligne${batch.rowCount > 1 ? 's' : ''} importée${batch.rowCount > 1 ? 's' : ''} pour revue.`,
  });
}

/**
 * Stages an assurance-vie fiscal-history CSV for review on the current account.
 *
 * @param _previousState Previous form state returned by useActionState.
 * @param formData Raw browser form payload.
 * @returns Form state describing validation or staging result.
 */
export async function stageLifeInsuranceTaxImportCsvAction(
  _previousState: PortfolioTaxImportFormState,
  formData: FormData,
): Promise<PortfolioTaxImportFormState> {
  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const accountId = getRequiredFormString(formData, 'accountId');
  const rateLimit = await enforceCurrentProfileRateLimit({
    action: 'stageLifeInsuranceTaxImportCsvAction',
    currentProfile,
    policyName: RATE_LIMIT_POLICY_NAMES.importStage,
    scope: createTaxImportRateLimitScope(accountId, 'life-insurance'),
  });

  if (!rateLimit.ok) {
    return actionErrorState({ message: rateLimit.message });
  }

  const importAccess = await assertCanUseTaxImports(currentProfile.profile.id);

  if (!importAccess.ok) {
    return actionErrorState({ message: importAccess.message });
  }

  const csvText = getRequiredFormString(formData, 'csvText');
  const fileName = getOptionalFormString(formData, 'fileName');

  const csvValidationError = getCsvStagingValidationError({
    csvText,
    invalidMessage:
      'Collez un CSV assurance-vie valide avant de lancer l’import.',
  });

  if (!accountId || csvValidationError) {
    return actionErrorState({
      message: csvValidationError ?? 'Ce compte est introuvable.',
    });
  }

  const batch = await tryStageLifeInsuranceTaxImportCsv({
    fileName,
    portfolioAccountId: accountId,
    profileId: currentProfile.profile.id,
    text: csvText,
  });

  if (batch === 'INVALID_CSV') {
    return actionErrorState({
      message:
        'Le CSV assurance-vie n’a pas pu être lu. Vérifiez les colonnes date, type, montant et support.',
    });
  }

  if (!batch) {
    return actionErrorState({
      message: 'Ce compte est introuvable.',
    });
  }

  return actionSuccessState({
    message: `${batch.rowCount} ligne${batch.rowCount > 1 ? 's' : ''} importée${batch.rowCount > 1 ? 's' : ''} pour revue.`,
  });
}

/**
 * Stages a PEE/PERCO fiscal-history CSV for review on the current account.
 *
 * @param _previousState Previous form state returned by useActionState.
 * @param formData Raw browser form payload.
 * @returns Form state describing validation or staging result.
 */
export async function stageEmployeeSavingsTaxImportCsvAction(
  _previousState: PortfolioTaxImportFormState,
  formData: FormData,
): Promise<PortfolioTaxImportFormState> {
  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const accountId = getRequiredFormString(formData, 'accountId');
  const rateLimit = await enforceCurrentProfileRateLimit({
    action: 'stageEmployeeSavingsTaxImportCsvAction',
    currentProfile,
    policyName: RATE_LIMIT_POLICY_NAMES.importStage,
    scope: createTaxImportRateLimitScope(accountId, 'employee-savings'),
  });

  if (!rateLimit.ok) {
    return actionErrorState({ message: rateLimit.message });
  }

  const importAccess = await assertCanUseTaxImports(currentProfile.profile.id);

  if (!importAccess.ok) {
    return actionErrorState({ message: importAccess.message });
  }

  const csvText = getRequiredFormString(formData, 'csvText');
  const fileName = getOptionalFormString(formData, 'fileName');

  const csvValidationError = getCsvStagingValidationError({
    csvText,
    invalidMessage:
      'Collez un CSV épargne salariale valide avant de lancer l’import.',
  });

  if (!accountId || csvValidationError) {
    return actionErrorState({
      message: csvValidationError ?? 'Ce compte est introuvable.',
    });
  }

  const batch = await tryStageEmployeeSavingsTaxImportCsv({
    fileName,
    portfolioAccountId: accountId,
    profileId: currentProfile.profile.id,
    text: csvText,
  });

  if (batch === 'INVALID_CSV') {
    return actionErrorState({
      message:
        'Le CSV épargne salariale n’a pas pu être lu. Vérifiez les colonnes date, type, montant et date de disponibilité.',
    });
  }

  if (!batch) {
    return actionErrorState({
      message: 'Ce compte est introuvable.',
    });
  }

  return actionSuccessState({
    message: `${batch.rowCount} ligne${batch.rowCount > 1 ? 's' : ''} importée${batch.rowCount > 1 ? 's' : ''} pour revue.`,
  });
}

/**
 * Applies one staged fiscal import batch to account fiscal history.
 *
 * @param _previousState Previous form state returned by useActionState.
 * @param formData Raw browser form payload.
 * @returns Form state describing apply result.
 */
export async function applyPortfolioTaxImportBatchAction(
  _previousState: PortfolioTaxImportFormState,
  formData: FormData,
): Promise<PortfolioTaxImportFormState> {
  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const accountId = getRequiredFormString(formData, 'accountId');
  const batchId = getRequiredFormString(formData, 'batchId');
  const rateLimit = await enforceCurrentProfileRateLimit({
    action: 'applyPortfolioTaxImportBatchAction',
    currentProfile,
    policyName: RATE_LIMIT_POLICY_NAMES.importApply,
    scope: createTaxImportRateLimitScope(accountId, batchId),
  });

  if (!rateLimit.ok) {
    return actionErrorState({ message: rateLimit.message });
  }

  const importAccess = await assertCanUseTaxImports(currentProfile.profile.id);

  if (!importAccess.ok) {
    return actionErrorState({ message: importAccess.message });
  }

  if (!accountId || !batchId) {
    return actionErrorState({
      message: 'L’import fiscal ciblé est invalide.',
    });
  }

  const result = await tryApplyPortfolioTaxImportBatch({
    batchId,
    profileId: currentProfile.profile.id,
  });

  if (!result.ok) {
    return actionErrorState({
      message:
        result.code === 'MISSING_ACCOUNT_SCOPE'
          ? 'Cet import doit être associé à un compte avant application.'
          : 'Cet import fiscal est introuvable.',
    });
  }

  await recomputePortfolioAnalyticsAfterTaxImportMutation(
    currentProfile.profile.id,
    accountId,
  );
  await revalidateTaxImportPaths(accountId, currentProfile.profile);

  return actionSuccessState({
    message: `${result.appliedRows} ligne${result.appliedRows > 1 ? 's' : ''} appliquée${result.appliedRows > 1 ? 's' : ''}.`,
  });
}

/**
 * Rejects one staged fiscal import batch from the current account.
 *
 * @param _previousState Previous form state returned by useActionState.
 * @param formData Raw browser form payload.
 * @returns Form state describing rejection result.
 */
export async function rejectPortfolioTaxImportBatchAction(
  _previousState: PortfolioTaxImportFormState,
  formData: FormData,
): Promise<PortfolioTaxImportFormState> {
  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const accountId = getRequiredFormString(formData, 'accountId');
  const batchId = getRequiredFormString(formData, 'batchId');
  const rateLimit = await enforceCurrentProfileRateLimit({
    action: 'rejectPortfolioTaxImportBatchAction',
    currentProfile,
    policyName: RATE_LIMIT_POLICY_NAMES.mutationDefault,
    scope: createTaxImportRateLimitScope(accountId, batchId),
  });

  if (!rateLimit.ok) {
    return actionErrorState({ message: rateLimit.message });
  }

  if (!accountId || !batchId) {
    return actionErrorState({
      message: 'L’import fiscal ciblé est invalide.',
    });
  }

  const result = await tryRejectPortfolioTaxImportBatch({
    batchId,
    profileId: currentProfile.profile.id,
  });

  if (!result.ok) {
    return actionErrorState({
      message: 'Cet import fiscal est introuvable.',
    });
  }

  await recomputePortfolioAnalyticsAfterTaxImportMutation(
    currentProfile.profile.id,
    accountId,
  );
  await revalidateTaxImportPaths(accountId, currentProfile.profile);

  return actionSuccessState({
    message: `${result.ignoredRows} ligne${result.ignoredRows > 1 ? 's' : ''} ignorée${result.ignoredRows > 1 ? 's' : ''}.`,
  });
}

/**
 * Rejects one staged fiscal import row from the current account.
 *
 * @param _previousState Previous form state returned by useActionState.
 * @param formData Raw browser form payload.
 * @returns Form state describing row rejection result.
 */
export async function rejectPortfolioTaxImportRowAction(
  _previousState: PortfolioTaxImportFormState,
  formData: FormData,
): Promise<PortfolioTaxImportFormState> {
  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const accountId = getRequiredFormString(formData, 'accountId');
  const batchId = getRequiredFormString(formData, 'batchId');
  const rowId = getRequiredFormString(formData, 'rowId');
  const rateLimit = await enforceCurrentProfileRateLimit({
    action: 'rejectPortfolioTaxImportRowAction',
    currentProfile,
    policyName: RATE_LIMIT_POLICY_NAMES.mutationDefault,
    scope: createTaxImportRateLimitScope(accountId, rowId || batchId),
  });

  if (!rateLimit.ok) {
    return actionErrorState({ message: rateLimit.message });
  }

  if (!accountId || !batchId || !rowId) {
    return actionErrorState({
      message: 'La ligne d’import fiscal ciblée est invalide.',
    });
  }

  const result = await tryRejectPortfolioTaxImportRow({
    batchId,
    profileId: currentProfile.profile.id,
    rowId,
  });

  if (!result.ok) {
    return actionErrorState({
      message: 'Cette ligne d’import fiscal est introuvable.',
    });
  }

  await recomputePortfolioAnalyticsAfterTaxImportMutation(
    currentProfile.profile.id,
    accountId,
  );
  await revalidateTaxImportPaths(accountId, currentProfile.profile);

  return actionSuccessState({
    message: 'Ligne ignorée.',
  });
}

function getRequiredFormString(formData: FormData, name: string) {
  const value = formData.get(name);

  return typeof value === 'string' ? value.trim() : '';
}

function getOptionalFormString(formData: FormData, name: string) {
  const value = getRequiredFormString(formData, name);

  return value ? value : null;
}

function createTaxImportRateLimitScope(accountId: string, kindOrId: string) {
  return [accountId, kindOrId].filter(Boolean).join(':') || undefined;
}

async function revalidateTaxImportPaths(
  accountId: string,
  profile: ProfileSummary,
) {
  await invalidatePortfolioCachesForAccount({ accountId, profile });
  revalidatePath(getAccountRoute(accountId));
  revalidatePath(APP_ROUTES.dashboard);
  revalidatePath(APP_ROUTES.accounts);
}

async function recomputePortfolioAnalyticsAfterTaxImportMutation(
  profileId: string,
  accountId: string,
) {
  await recomputePortfolioAnalyticsForTouchedAccounts({
    accountIds: [accountId],
    profileId,
    reason: PORTFOLIO_ANALYTICS_REBUILD_REASONS.mutation,
  });
}

async function tryStageCryptoTaxImportCsv(
  input: Parameters<typeof stageCryptoTaxImportCsv>[0],
) {
  try {
    return await stageCryptoTaxImportCsv(input);
  } catch (error) {
    if (!isCsvParsingError(error)) {
      throw error;
    }

    return 'INVALID_CSV' as const;
  }
}

async function tryStageBrokerageTaxImportCsv(
  input: Parameters<typeof stageBrokerageTaxImportCsv>[0],
) {
  try {
    return await stageBrokerageTaxImportCsv(input);
  } catch (error) {
    if (!isCsvParsingError(error)) {
      throw error;
    }

    return 'INVALID_CSV' as const;
  }
}

async function tryStageLifeInsuranceTaxImportCsv(
  input: Parameters<typeof stageLifeInsuranceTaxImportCsv>[0],
) {
  try {
    return await stageLifeInsuranceTaxImportCsv(input);
  } catch (error) {
    if (!isCsvParsingError(error)) {
      throw error;
    }

    return 'INVALID_CSV' as const;
  }
}

async function tryStageEmployeeSavingsTaxImportCsv(
  input: Parameters<typeof stageEmployeeSavingsTaxImportCsv>[0],
) {
  try {
    return await stageEmployeeSavingsTaxImportCsv(input);
  } catch (error) {
    if (!isCsvParsingError(error)) {
      throw error;
    }

    return 'INVALID_CSV' as const;
  }
}

async function tryApplyPortfolioTaxImportBatch(
  input: Parameters<typeof applyPortfolioTaxImportBatch>[0],
) {
  return applyPortfolioTaxImportBatch(input);
}

async function tryRejectPortfolioTaxImportBatch(
  input: Parameters<typeof rejectPortfolioTaxImportBatch>[0],
) {
  return rejectPortfolioTaxImportBatch(input);
}

async function tryRejectPortfolioTaxImportRow(
  input: Parameters<typeof rejectPortfolioTaxImportRow>[0],
) {
  return rejectPortfolioTaxImportRow(input);
}

function isCsvParsingError(error: unknown) {
  if (!(error instanceof Error)) {
    return false;
  }

  const code =
    'code' in error && typeof error.code === 'string' ? error.code : '';

  return error.name === 'CsvError' || code.startsWith('CSV_');
}
