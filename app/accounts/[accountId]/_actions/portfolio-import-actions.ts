'use server';

/**
 * @fileoverview Server actions for staging, previewing, applying, and rejecting
 * account-scoped portfolio CSV imports.
 */

import { revalidatePath } from 'next/cache';

import {
  actionErrorState,
  actionIdleState,
  actionSuccessState,
} from '@/lib/actions/action-state';
import {
  assertCanCreatePortfolioPositions,
  assertCanCreatePortfolioTransactions,
  assertCanCreateValuations,
  assertCanUsePortfolioImports,
  withBillingQuotaLock,
} from '@/lib/billing/billing-usage';
import { requireCurrentProfile } from '@/lib/auth/profile-runtime';
import type { ProfileSummary } from '@/lib/auth/profile';
import { invalidatePortfolioCachesForAccount } from '@/lib/cache/portfolio-cache-invalidation';
import {
  PORTFOLIO_IMPORT_KINDS,
  PORTFOLIO_IMPORT_ROW_STATUSES,
} from '@/lib/constants/portfolio';
import { APP_ROUTES, getAccountRoute } from '@/lib/constants/routes';
import { captureServerError } from '@/lib/observability/server-error-tracking';
import { writeServerLog } from '@/lib/observability/server-logger';
import {
  getPrismaPortfolioImportBatchWithRowsForProfile,
  updatePrismaPortfolioImportBatchStatus,
  updatePrismaPortfolioImportRowsStatus,
  type PortfolioImportBatchWithRows,
  type PortfolioImportRowStatusCounts,
} from '@/lib/portfolio/imports/portfolio-import-repository';
import {
  PORTFOLIO_ANALYTICS_REBUILD_REASONS,
  recomputePortfolioAnalyticsForTouchedAccounts,
} from '@/lib/portfolio/portfolio-analytics-aggregate-rebuild';
import { detectPortfolioImportKindFromCsvHeader } from '@/lib/portfolio/imports/portfolio-import-csv';
import {
  applyPortfolioValuationsImportBatch,
  stagePortfolioValuationsCsv,
} from '@/lib/portfolio/imports/portfolio-valuation-imports';
import {
  applyPortfolioPositionsImportBatch,
  stagePortfolioPositionsCsv,
} from '@/lib/portfolio/imports/portfolio-position-imports';
import {
  applyPortfolioTransactionsImportBatch,
  stagePortfolioTransactionsCsv,
} from '@/lib/portfolio/imports/portfolio-transaction-imports';
import { getPortfolioImportCsvLimitError } from '@/lib/portfolio/imports/portfolio-import-limits';
import { enforceCurrentProfileRateLimit } from '@/lib/rate-limit/actions';
import { RATE_LIMIT_POLICY_NAMES } from '@/lib/rate-limit/policies';
import type {
  PortfolioImportKind,
  PortfolioImportRowStatus,
} from '@/lib/types/portfolio';

export type PortfolioImportPreviewRow = {
  errorMessage: string | null;
  id: string;
  rawData: Record<string, string>;
  rowIndex: number;
  status: PortfolioImportRowStatus;
};

export type PortfolioImportBatchPreview = {
  id: string;
  kind: PortfolioImportKind;
  rowCount: number;
  rowStatusCounts: PortfolioImportRowStatusCounts;
  rows: PortfolioImportPreviewRow[];
  status: PortfolioImportBatchWithRows['status'];
};

export type PortfolioImportActionState = {
  batch: PortfolioImportBatchPreview | null;
  focusField: 'csvText' | null;
  message: string | null;
  status: 'error' | 'idle' | 'success';
};

const getInitialPortfolioImportActionState = (): PortfolioImportActionState =>
  actionIdleState({
    batch: null,
    focusField: null,
    message: null,
  });

const VALUATION_IMPORT_SUCCESS_MESSAGE =
  'Le fichier est prêt à être vérifié avant application.';
const POSITION_IMPORT_SUCCESS_MESSAGE =
  'Les supports sont prêts à être vérifiés avant création.';
const TRANSACTION_IMPORT_SUCCESS_MESSAGE =
  'Les opérations sont prêtes à être vérifiées avant application.';
const UNSUPPORTED_IMPORT_KIND_MESSAGE =
  'Ce type d’import n’est pas encore disponible.';
const INACCESSIBLE_IMPORT_MESSAGE = 'Cet import est introuvable.';
const EMPTY_CSV_MESSAGE = 'Collez le contenu CSV à importer.';
const PORTFOLIO_IMPORT_KIND_LABELS = {
  [PORTFOLIO_IMPORT_KINDS.positionsCsv]: 'positions',
  [PORTFOLIO_IMPORT_KINDS.transactionsCsv]: 'opérations',
  [PORTFOLIO_IMPORT_KINDS.valuationsCsv]: 'valorisations',
} as const satisfies Record<PortfolioImportKind, string>;

/**
 * Stages a portfolio CSV import without writing business portfolio data.
 *
 * @param previousState Previous action state from `useActionState`.
 * @param formData Browser form payload containing account id, kind, file name,
 * and CSV text.
 * @returns Preview state for the newly staged batch.
 */
export async function stagePortfolioImportCsvAction(
  previousState: PortfolioImportActionState = getInitialPortfolioImportActionState(),
  formData: FormData,
): Promise<PortfolioImportActionState> {
  void previousState;

  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const accountId = readRequiredFormString(formData, 'accountId');
  const kind = readPortfolioImportKind(formData);
  const rateLimit = await enforceCurrentProfileRateLimit({
    action: 'stagePortfolioImportCsvAction',
    currentProfile,
    policyName: RATE_LIMIT_POLICY_NAMES.importStage,
    scope: createImportRateLimitScope(accountId, kind),
  });

  if (!rateLimit.ok) {
    return getPortfolioImportErrorState(rateLimit.message);
  }

  const importAccess = await assertCanUsePortfolioImports(
    currentProfile.profile.id,
  );

  if (!importAccess.ok) {
    return getPortfolioImportErrorState(importAccess.message);
  }

  const text = readRequiredFormString(formData, 'csvText');
  const fileName = formData.get('fileName')?.toString().trim() || null;
  const preStageValidation = getPortfolioImportPreStageValidation({
    accountId,
    kind,
    text,
  });

  if (!preStageValidation.ok) {
    return preStageValidation.error;
  }

  const importKind = preStageValidation.kind;

  try {
    const batch = await stagePortfolioImportBatchByKind({
      accountId,
      fileName,
      kind: importKind,
      profileId: currentProfile.profile.id,
      text,
    });

    if (!batch) {
      return getPortfolioImportErrorState(
        importKind === PORTFOLIO_IMPORT_KINDS.transactionsCsv
          ? UNSUPPORTED_IMPORT_KIND_MESSAGE
          : INACCESSIBLE_IMPORT_MESSAGE,
      );
    }

    const preview = await loadPortfolioImportBatchPreview({
      batchId: batch.id,
      profileId: currentProfile.profile.id,
    });

    writePortfolioImportLog('portfolio_import.staged', {
      accountId,
      batchId: batch.id,
      kind: importKind,
      rowCount: preview?.rowCount ?? batch.rowCount,
      ...getPortfolioImportLogCounts(preview),
    });

    return actionSuccessState({
      batch: preview,
      focusField: null,
      message: getPortfolioImportStageSuccessMessage(importKind),
    });
  } catch (error) {
    captureServerError(error, {
      event: 'portfolio_import.stage_failed',
      fields: {
        accountId,
        kind: importKind,
      },
      operation: 'stage_portfolio_import_csv',
      route: getAccountRoute(accountId),
    });

    return getPortfolioImportErrorState(
      'Le fichier CSV est invalide. Vérifiez le séparateur ; et les colonnes du template.',
      'csvText',
    );
  }
}

async function stagePortfolioImportBatchByKind(input: {
  accountId: string;
  fileName: string | null;
  kind: PortfolioImportKind;
  profileId: string;
  text: string;
}) {
  if (input.kind === PORTFOLIO_IMPORT_KINDS.positionsCsv) {
    return stagePortfolioPositionsCsv({
      fileName: input.fileName,
      portfolioAccountId: input.accountId,
      profileId: input.profileId,
      text: input.text,
    });
  }

  if (input.kind === PORTFOLIO_IMPORT_KINDS.valuationsCsv) {
    return stagePortfolioValuationsCsv({
      fileName: input.fileName,
      portfolioAccountId: input.accountId,
      profileId: input.profileId,
      text: input.text,
    });
  }

  if (input.kind === PORTFOLIO_IMPORT_KINDS.transactionsCsv) {
    return stagePortfolioTransactionsCsv({
      fileName: input.fileName,
      portfolioAccountId: input.accountId,
      profileId: input.profileId,
      text: input.text,
    });
  }

  return null;
}

async function applyPortfolioImportBatchByKind(input: {
  accountId: string;
  batchId: string;
  kind: PortfolioImportKind;
  profileId: string;
}) {
  if (input.kind === PORTFOLIO_IMPORT_KINDS.positionsCsv) {
    return applyPortfolioPositionsImportBatch({
      batchId: input.batchId,
      portfolioAccountId: input.accountId,
      profileId: input.profileId,
    });
  }

  if (input.kind === PORTFOLIO_IMPORT_KINDS.transactionsCsv) {
    return applyPortfolioTransactionsImportBatch({
      batchId: input.batchId,
      portfolioAccountId: input.accountId,
      profileId: input.profileId,
    });
  }

  if (input.kind === PORTFOLIO_IMPORT_KINDS.valuationsCsv) {
    return applyPortfolioValuationsImportBatch({
      batchId: input.batchId,
      portfolioAccountId: input.accountId,
      profileId: input.profileId,
    });
  }

  return { code: 'INVALID_BATCH_KIND', ok: false as const };
}

function getPortfolioImportStageSuccessMessage(kind: PortfolioImportKind) {
  if (kind === PORTFOLIO_IMPORT_KINDS.positionsCsv) {
    return POSITION_IMPORT_SUCCESS_MESSAGE;
  }

  if (kind === PORTFOLIO_IMPORT_KINDS.transactionsCsv) {
    return TRANSACTION_IMPORT_SUCCESS_MESSAGE;
  }

  return VALUATION_IMPORT_SUCCESS_MESSAGE;
}

function getPortfolioImportPreStageValidation(input: {
  accountId: string;
  kind: PortfolioImportKind | null;
  text: string;
}):
  | { error: PortfolioImportActionState; ok: false }
  | { kind: PortfolioImportKind; ok: true } {
  if (!input.accountId || !input.kind) {
    return {
      error: getPortfolioImportErrorState(UNSUPPORTED_IMPORT_KIND_MESSAGE),
      ok: false,
    };
  }

  if (!input.text) {
    return {
      error: getPortfolioImportErrorState(EMPTY_CSV_MESSAGE, 'csvText'),
      ok: false,
    };
  }

  const limitError = getPortfolioImportCsvLimitError(input.text);

  if (limitError) {
    return {
      error: getPortfolioImportErrorState(limitError, 'csvText'),
      ok: false,
    };
  }

  const detectedKind = detectPortfolioImportKindFromCsvHeader(input.text);

  if (detectedKind && detectedKind !== input.kind) {
    return {
      error: getPortfolioImportErrorState(
        `Ce fichier ressemble à un CSV de ${PORTFOLIO_IMPORT_KIND_LABELS[detectedKind]}. Sélectionnez le type d’import ${PORTFOLIO_IMPORT_KIND_LABELS[detectedKind]} avant de prévisualiser.`,
        'csvText',
      ),
      ok: false,
    };
  }

  return { kind: input.kind, ok: true };
}

/**
 * Applies every ready row from one staged portfolio import batch.
 *
 * @param previousState Previous action state from `useActionState`.
 * @param formData Browser form payload containing account id, batch id, and
 * kind.
 * @returns Updated preview state after transactional application.
 */
export async function applyPortfolioImportBatchAction(
  previousState: PortfolioImportActionState = getInitialPortfolioImportActionState(),
  formData: FormData,
): Promise<PortfolioImportActionState> {
  void previousState;

  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const accountId = readRequiredFormString(formData, 'accountId');
  const batchId = readRequiredFormString(formData, 'batchId');
  const kind = readPortfolioImportKind(formData);
  const rateLimit = await enforceCurrentProfileRateLimit({
    action: 'applyPortfolioImportBatchAction',
    currentProfile,
    policyName: RATE_LIMIT_POLICY_NAMES.importApply,
    scope: createImportRateLimitScope(accountId, kind),
  });

  if (!rateLimit.ok) {
    return getPortfolioImportErrorState(rateLimit.message);
  }

  if (!accountId || !batchId || !kind) {
    return getPortfolioImportErrorState(UNSUPPORTED_IMPORT_KIND_MESSAGE);
  }

  const result = await applyPortfolioImportBatchWithinQuota({
    accountId,
    batchId,
    kind,
    profileId: currentProfile.profile.id,
  });

  return handlePortfolioImportApplyResult({
    accountId,
    batchId,
    kind,
    profile: currentProfile.profile,
    result,
  });
}

async function handlePortfolioImportApplyResult(input: {
  accountId: string;
  batchId: string;
  kind: PortfolioImportKind;
  profile: ProfileSummary;
  result: Awaited<ReturnType<typeof applyPortfolioImportBatchWithinQuota>>;
}): Promise<PortfolioImportActionState> {
  const { accountId, batchId, kind, profile, result } = input;

  if (!result.ok && 'message' in result) {
    writePortfolioImportLog('portfolio_import.apply_rejected', {
      accountId,
      batchId,
      kind,
      reason: 'QUOTA_EXCEEDED',
    });

    return actionErrorState({
      batch: 'preview' in result ? result.preview : null,
      focusField: null,
      message: result.message,
    });
  }

  if (!result.ok) {
    writePortfolioImportLog('portfolio_import.apply_rejected', {
      accountId,
      batchId,
      kind,
      reason: result.code,
    });

    return getPortfolioImportErrorState(INACCESSIBLE_IMPORT_MESSAGE);
  }

  await recomputePortfolioAnalyticsAfterImportMutation(profile.id, accountId);
  await revalidatePortfolioImportMutationPaths(accountId, profile);

  const preview = await loadPortfolioImportBatchPreview({
    batchId,
    profileId: profile.id,
  });

  writePortfolioImportLog('portfolio_import.applied', {
    accountId,
    appliedRows: result.appliedRows,
    batchId,
    failedRows: result.failedRows,
    kind,
    rowCount: preview?.rowCount ?? null,
    ...getPortfolioImportLogCounts(preview),
  });

  return actionSuccessState({
    batch: preview,
    focusField: null,
    message:
      result.failedRows > 0
        ? `${result.appliedRows} ligne(s) appliquée(s). Certaines lignes restent à corriger.`
        : `${result.appliedRows} ligne(s) appliquée(s).`,
  });
}

async function applyPortfolioImportBatchWithinQuota(input: {
  accountId: string;
  batchId: string;
  kind: PortfolioImportKind;
  profileId: string;
}) {
  return withBillingQuotaLock(input.profileId, async () => {
    const quota = await getPortfolioImportQuotaCheck({
      batchId: input.batchId,
      kind: input.kind,
      profileId: input.profileId,
    });

    if (!quota.ok) {
      return quota;
    }

    return applyPortfolioImportBatchByKind(input);
  });
}

/**
 * Rejects a staged import batch without applying business data.
 *
 * @param previousState Previous action state from `useActionState`.
 * @param formData Browser form payload containing the batch id.
 * @returns Action state confirming the rejection.
 */
export async function rejectPortfolioImportBatchAction(
  previousState: PortfolioImportActionState = getInitialPortfolioImportActionState(),
  formData: FormData,
): Promise<PortfolioImportActionState> {
  void previousState;

  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const batchId = readRequiredFormString(formData, 'batchId');
  const rateLimit = await enforceCurrentProfileRateLimit({
    action: 'rejectPortfolioImportBatchAction',
    currentProfile,
    policyName: RATE_LIMIT_POLICY_NAMES.mutationDefault,
    scope: batchId || undefined,
  });

  if (!rateLimit.ok) {
    return getPortfolioImportErrorState(rateLimit.message);
  }

  if (!batchId) {
    return getPortfolioImportErrorState(INACCESSIBLE_IMPORT_MESSAGE);
  }

  const rejected = await updatePrismaPortfolioImportBatchStatus({
    batchId,
    profileId: currentProfile.profile.id,
    status: 'REJECTED',
  });

  if (!rejected) {
    return getPortfolioImportErrorState(INACCESSIBLE_IMPORT_MESSAGE);
  }

  writePortfolioImportLog('portfolio_import.rejected', {
    batchId,
  });

  return actionSuccessState({
    batch: null,
    focusField: null,
    message: 'Import rejeté. Aucune donnée patrimoniale n’a été modifiée.',
  });
}

/**
 * Ignores one staged import row before applying the batch.
 *
 * @param previousState Previous action state from `useActionState`.
 * @param formData Browser form payload containing the batch and row ids.
 * @returns Updated preview for the batch.
 */
export async function rejectPortfolioImportRowAction(
  previousState: PortfolioImportActionState = getInitialPortfolioImportActionState(),
  formData: FormData,
): Promise<PortfolioImportActionState> {
  void previousState;

  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const batchId = readRequiredFormString(formData, 'batchId');
  const rowId = readRequiredFormString(formData, 'rowId');
  const rateLimit = await enforceCurrentProfileRateLimit({
    action: 'rejectPortfolioImportRowAction',
    currentProfile,
    policyName: RATE_LIMIT_POLICY_NAMES.mutationDefault,
    scope: rowId || batchId || undefined,
  });

  if (!rateLimit.ok) {
    return getPortfolioImportErrorState(rateLimit.message);
  }

  if (!batchId || !rowId) {
    return getPortfolioImportErrorState(INACCESSIBLE_IMPORT_MESSAGE);
  }

  const updatedRows = await updatePrismaPortfolioImportRowsStatus({
    batchId,
    profileId: currentProfile.profile.id,
    rowIds: [rowId],
    status: PORTFOLIO_IMPORT_ROW_STATUSES.ignored,
  });

  if (updatedRows === 0) {
    return getPortfolioImportErrorState(INACCESSIBLE_IMPORT_MESSAGE);
  }

  const preview = await loadPortfolioImportBatchPreview({
    batchId,
    profileId: currentProfile.profile.id,
  });

  writePortfolioImportLog('portfolio_import.row_ignored', {
    batchId,
    rowId,
    ...getPortfolioImportLogCounts(preview),
  });

  return actionSuccessState({
    batch: preview,
    focusField: null,
    message: 'Ligne ignorée pour cet import.',
  });
}

async function getPortfolioImportQuotaCheck(input: {
  batchId: string;
  kind: PortfolioImportKind;
  profileId: string;
}): Promise<
  | { ok: true }
  | {
      message: string;
      ok: false;
      preview: PortfolioImportBatchPreview | null;
    }
> {
  if (
    input.kind !== PORTFOLIO_IMPORT_KINDS.positionsCsv &&
    input.kind !== PORTFOLIO_IMPORT_KINDS.transactionsCsv &&
    input.kind !== PORTFOLIO_IMPORT_KINDS.valuationsCsv
  ) {
    return { ok: true };
  }

  const preview = await loadPortfolioImportBatchPreview({
    batchId: input.batchId,
    profileId: input.profileId,
  });

  if (!preview) {
    return { ok: true };
  }

  const readyRows = preview.rowStatusCounts.READY;

  if (readyRows === 0) {
    return { ok: true };
  }

  const quota = await getQuotaCheckForImportKind({
    kind: input.kind,
    profileId: input.profileId,
    readyRows,
  });

  if (quota.ok) {
    return { ok: true };
  }

  return {
    message: quota.message,
    ok: false,
    preview,
  };
}

async function getQuotaCheckForImportKind(input: {
  kind: PortfolioImportKind;
  profileId: string;
  readyRows: number;
}) {
  if (input.kind === PORTFOLIO_IMPORT_KINDS.positionsCsv) {
    return assertCanCreatePortfolioPositions(input.profileId, input.readyRows);
  }

  if (input.kind === PORTFOLIO_IMPORT_KINDS.transactionsCsv) {
    return assertCanCreatePortfolioTransactions(
      input.profileId,
      input.readyRows,
    );
  }

  return assertCanCreateValuations(input.profileId, input.readyRows);
}

function getPortfolioImportErrorState(
  message: string,
  focusField: PortfolioImportActionState['focusField'] = null,
) {
  return actionErrorState({
    batch: null,
    focusField,
    message,
  });
}

async function loadPortfolioImportBatchPreview(input: {
  batchId: string;
  profileId: string;
}) {
  const batch = await getPrismaPortfolioImportBatchWithRowsForProfile(input);

  if (!batch) {
    return null;
  }

  return mapPortfolioImportBatchPreview(batch);
}

function mapPortfolioImportBatchPreview(
  batch: PortfolioImportBatchWithRows,
): PortfolioImportBatchPreview {
  return {
    id: batch.id,
    kind: batch.kind,
    rowCount: batch.rowCount,
    rowStatusCounts: getPortfolioImportRowStatusCounts(batch.rows),
    rows: batch.rows.slice(0, 25).map((row) => ({
      errorMessage: row.errorMessage,
      id: row.id,
      rawData: getPortfolioImportRawDataPreview(row.rawData),
      rowIndex: row.rowIndex,
      status: row.status,
    })),
    status: batch.status,
  };
}

function getPortfolioImportRowStatusCounts(
  rows: readonly PortfolioImportBatchWithRows['rows'][number][],
): PortfolioImportRowStatusCounts {
  return {
    APPLIED: countRowsByStatus(rows, PORTFOLIO_IMPORT_ROW_STATUSES.applied),
    ERROR: countRowsByStatus(rows, PORTFOLIO_IMPORT_ROW_STATUSES.error),
    IGNORED: countRowsByStatus(rows, PORTFOLIO_IMPORT_ROW_STATUSES.ignored),
    NEEDS_RESOLUTION: countRowsByStatus(
      rows,
      PORTFOLIO_IMPORT_ROW_STATUSES.needsResolution,
    ),
    READY: countRowsByStatus(rows, PORTFOLIO_IMPORT_ROW_STATUSES.ready),
  };
}

function countRowsByStatus(
  rows: readonly PortfolioImportBatchWithRows['rows'][number][],
  status: PortfolioImportRowStatus,
) {
  return rows.filter((row) => row.status === status).length;
}

function getPortfolioImportRawDataPreview(
  rawData: PortfolioImportBatchWithRows['rows'][number]['rawData'],
) {
  if (!rawData || typeof rawData !== 'object' || Array.isArray(rawData)) {
    return {};
  }

  return Object.fromEntries(
    Object.entries(rawData).map(([key, value]) => [
      key,
      typeof value === 'string' ? value : String(value ?? ''),
    ]),
  );
}

function readRequiredFormString(formData: FormData, key: string) {
  return formData.get(key)?.toString().trim() ?? '';
}

function readPortfolioImportKind(formData: FormData) {
  const value = readRequiredFormString(formData, 'kind');

  if (
    value === PORTFOLIO_IMPORT_KINDS.valuationsCsv ||
    value === PORTFOLIO_IMPORT_KINDS.positionsCsv ||
    value === PORTFOLIO_IMPORT_KINDS.transactionsCsv
  ) {
    return value;
  }

  return null;
}

function createImportRateLimitScope(
  accountId: string,
  kind: PortfolioImportKind | null,
) {
  return [accountId, kind].filter(Boolean).join(':') || undefined;
}

async function revalidatePortfolioImportMutationPaths(
  accountId: string,
  profile: ProfileSummary,
) {
  await invalidatePortfolioCachesForAccount({ accountId, profile });
  revalidatePath(getAccountRoute(accountId));
  revalidatePath(APP_ROUTES.dashboard);
  revalidatePath(APP_ROUTES.accounts);
}

async function recomputePortfolioAnalyticsAfterImportMutation(
  profileId: string,
  accountId: string,
) {
  await recomputePortfolioAnalyticsForTouchedAccounts({
    accountIds: [accountId],
    profileId,
    reason: PORTFOLIO_ANALYTICS_REBUILD_REASONS.mutation,
  });
}

function getPortfolioImportLogCounts(
  preview: PortfolioImportBatchPreview | null,
) {
  return {
    errorRows: preview?.rowStatusCounts.ERROR ?? 0,
    ignoredRows: preview?.rowStatusCounts.IGNORED ?? 0,
    needsResolutionRows: preview?.rowStatusCounts.NEEDS_RESOLUTION ?? 0,
    readyRows: preview?.rowStatusCounts.READY ?? 0,
    statusAppliedRows: preview?.rowStatusCounts.APPLIED ?? 0,
  };
}

function writePortfolioImportLog(
  event: string,
  fields: Parameters<typeof writeServerLog>[0]['fields'],
) {
  writeServerLog({
    event,
    fields: fields ?? {},
    level: 'info',
  });
}
