'use client';

/**
 * @fileoverview Client-side state machine for account CSV import dialogs.
 */

import { useRouter } from 'next/navigation';
import {
  useActionState,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { getBillingQuotaErrorKey } from '@/lib/billing/billing-quota-messages';
import {
  ANALYTICS_ERROR_CATEGORIES,
  ANALYTICS_EVENTS,
  ANALYTICS_ONBOARDING_STEPS,
  ANALYTICS_SOURCES,
  captureAnalyticsEvent,
  getAnalyticsImportKind,
} from '@/lib/analytics/client';
import { PORTFOLIO_IMPORT_KINDS } from '@/lib/constants/portfolio';
import { useActionStateFeedback } from '@/lib/hooks/use-action-state-feedback';
import { detectPortfolioImportKindFromCsvHeader } from '@/lib/portfolio/imports/portfolio-import-csv';
import {
  getPortfolioImportCsvLimitError,
  PORTFOLIO_IMPORT_MAX_CSV_BYTES,
} from '@/lib/portfolio/imports/portfolio-import-limits';
import type {
  PortfolioAccountKind,
  PortfolioImportKind,
} from '@/lib/types/portfolio';

import {
  applyPortfolioImportBatchAction,
  rejectPortfolioImportBatchAction,
  stagePortfolioImportCsvAction,
  type PortfolioImportActionState,
  type PortfolioImportBatchPreview,
} from '../_actions/portfolio-import-actions';
import { getPortfolioImportCopy } from '../_components/portfolio-import-copy';
import { useBillingQuotaDialogState } from '../../use-billing-quota-dialog-state';

const INITIAL_IMPORT_STATE: PortfolioImportActionState = {
  batch: null,
  focusField: null,
  message: null,
  status: 'idle',
};

type PortfolioImportActionSource = 'apply' | 'reject' | 'stage';

/**
 * Coordinates import dialog draft state, CSV file loading, Server Actions, and
 * staged batch visibility.
 *
 * @param props Account envelope and optional locked import kind supplied by the caller.
 * @returns State and handlers needed by the import dialog presentation.
 */
export function usePortfolioImportWizard({
  accountKind,
  kind,
}: {
  accountKind: PortfolioAccountKind;
  kind?: PortfolioImportKind | undefined;
}) {
  const [open, setOpen] = useState(false);
  const csvInputRef = useRef<HTMLTextAreaElement>(null);
  const previewRef = useRef<HTMLElement>(null);
  const isKindLocked = Boolean(kind);

  const draftState = usePortfolioImportDraftState({
    initialKind: kind ?? PORTFOLIO_IMPORT_KINDS.valuationsCsv,
    isKindLocked,
  });

  const importActions = usePortfolioImportServerActions({
    resetImportDraftFields: draftState.resetImportDraftFields,
  });

  const copy = getPortfolioImportCopy(draftState.selectedKind, accountKind);
  const detectedCsvKind = useMemo(
    () => detectPortfolioImportKindFromCsvHeader(draftState.csvText),
    [draftState.csvText],
  );
  const csvKindMismatch =
    Boolean(detectedCsvKind) && detectedCsvKind !== draftState.selectedKind;
  const currentState = getCurrentImportState({
    applyState: importActions.applyState,
    lastActionSource: importActions.lastActionSource,
    rejectState: importActions.rejectState,
    stageState: importActions.stageState,
  });
  const currentBatch = getVisiblePortfolioImportBatch({
    batch: currentState.batch,
    dismissedBatchId: importActions.dismissedBatchId,
    selectedKind: draftState.selectedKind,
  });
  const isResultBatch = isAppliedPortfolioImportResultBatch(currentBatch);
  const canApply = canApplyPortfolioImportBatch(currentBatch);
  const canStage = canStagePortfolioImportCsv({
    csvKindMismatch,
    csvText: draftState.csvText,
    fileError: draftState.fileError,
    stagePending: importActions.stagePending,
  });
  const templateDownloadHref = useMemo(
    () => `data:text/csv;charset=utf-8,${encodeURIComponent(copy.template)}`,
    [copy.template],
  );
  const headerCopy = getPortfolioImportDialogHeaderCopy({
    copy,
    isResultBatch,
  });

  useEffect(() => {
    if (importActions.stageState.status !== 'success' || !currentBatch) {
      return;
    }

    const previewElement = previewRef.current;

    if (typeof previewElement?.scrollIntoView !== 'function') {
      return;
    }

    previewElement.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
  }, [currentBatch, importActions.stageState.status]);

  async function copyTemplateToClipboard() {
    await navigator.clipboard.writeText(copy.template);
  }

  async function loadCsvFile(file: File | null) {
    await draftState.loadCsvFile(file);
  }

  function updateSelectedKind(nextKind: PortfolioImportKind) {
    draftState.updateSelectedKind(nextKind);
    importActions.setDismissedBatchId(null);
  }

  function applyCsvText(nextText: string) {
    draftState.applyCsvText(nextText);
  }

  function resetImportDraft(batchId: string) {
    refreshAppliedImportResultIfNeeded({
      batch: currentBatch,
      routerRefresh: importActions.routerRefresh,
    });
    importActions.setDismissedBatchId(batchId);
    importActions.setLastActionSource('stage');
    draftState.resetImportDraftFields();
  }

  function closeImportDialog(nextOpen: boolean) {
    if (!nextOpen) {
      refreshAppliedImportResultIfNeeded({
        batch: currentBatch,
        routerRefresh: importActions.routerRefresh,
      });
    }

    setOpen(nextOpen);
  }

  return {
    applyAction: importActions.applyAction,
    applyCsvText,
    applyPending: importActions.applyPending,
    canApply,
    canStage,
    copy,
    copyTemplateToClipboard,
    csvInputRef,
    csvText: draftState.csvText,
    currentBatch,
    currentState,
    detectedCsvKind,
    dismissedBatchId: importActions.dismissedBatchId,
    fileError: draftState.fileError,
    formResetKey: draftState.formResetKey,
    headerCopy,
    isKindLocked,
    isResultBatch,
    loadCsvFile,
    open,
    previewRef,
    rejectAction: importActions.rejectAction,
    rejectPending: importActions.rejectPending,
    resetImportDraft,
    selectedFileName: draftState.selectedFileName,
    selectedKind: draftState.selectedKind,
    setOpen: closeImportDialog,
    stageAction: importActions.stageAction,
    stagePending: importActions.stagePending,
    templateDownloadHref,
    updateSelectedKind,
    upgradeDialogOpen: importActions.upgradeDialogOpen,
    upgradeReasonKey: importActions.upgradeReasonKey,
    setUpgradeDialogOpen: importActions.setUpgradeDialogOpen,
    resetUpgradeDialogDismissal: importActions.resetUpgradeDialogDismissal,
  };
}

function isAppliedPortfolioImportResultBatch(
  batch: PortfolioImportBatchPreview | null,
): batch is PortfolioImportBatchPreview {
  return batch?.status === 'APPLIED' || batch?.status === 'FAILED';
}

function refreshAppliedImportResultIfNeeded(input: {
  batch: PortfolioImportBatchPreview | null;
  routerRefresh: () => void;
}) {
  if (!isAppliedPortfolioImportResultBatch(input.batch)) {
    return;
  }

  if (input.batch.rowStatusCounts.APPLIED === 0) {
    return;
  }

  input.routerRefresh();
}

function canApplyPortfolioImportBatch(
  batch: PortfolioImportBatchPreview | null,
) {
  return Boolean(
    batch && batch.rowStatusCounts.READY > 0 && batch.status === 'STAGED',
  );
}

function usePortfolioImportDraftState({
  initialKind,
  isKindLocked,
}: {
  initialKind: PortfolioImportKind;
  isKindLocked: boolean;
}) {
  const [selectedKind, setSelectedKind] = useState(initialKind);
  const [csvText, setCsvText] = useState('');
  const [fileError, setFileError] = useState<string | null>(null);
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [formResetKey, setFormResetKey] = useState(0);

  const resetImportDraftFields = useCallback(() => {
    setCsvText('');
    setFileError(null);
    setSelectedFileName(null);
    setFormResetKey((currentKey) => currentKey + 1);
  }, []);

  const applyCsvText = useCallback(
    (nextText: string) => {
      const nextDetectedKind = detectPortfolioImportKindFromCsvHeader(nextText);

      if (!isKindLocked && nextDetectedKind) {
        setSelectedKind(nextDetectedKind);
      }

      setFileError(null);
      setCsvText(nextText);
    },
    [isKindLocked],
  );

  const loadCsvFile = useCallback(
    async (file: File | null) => {
      if (!file) {
        return;
      }

      if (file.size > PORTFOLIO_IMPORT_MAX_CSV_BYTES) {
        setFileError('Le fichier CSV dépasse la taille maximale autorisée.');
        setSelectedFileName(file.name);
        return;
      }

      setFileError(null);
      setSelectedFileName(file.name);
      applyCsvText(await readCsvFileText(file));
    },
    [applyCsvText],
  );

  const updateSelectedKind = useCallback(
    (nextKind: PortfolioImportKind) => {
      setSelectedKind(nextKind);
      resetImportDraftFields();
    },
    [resetImportDraftFields],
  );

  return {
    applyCsvText,
    csvText,
    fileError,
    formResetKey,
    loadCsvFile,
    resetImportDraftFields,
    selectedFileName,
    selectedKind,
    updateSelectedKind,
  };
}

function usePortfolioImportServerActions({
  resetImportDraftFields,
}: {
  resetImportDraftFields: () => void;
}) {
  const router = useRouter();
  const [dismissedBatchId, setDismissedBatchId] = useState<string | null>(null);
  const [lastActionSource, setLastActionSource] =
    useState<PortfolioImportActionSource>('stage');

  const stageAndMarkAction = useCallback(
    async (
      previousState: PortfolioImportActionState,
      formData: FormData,
    ): Promise<PortfolioImportActionState> => {
      setLastActionSource('stage');
      setDismissedBatchId(null);

      const nextState = await stagePortfolioImportCsvAction(
        previousState,
        formData,
      );

      capturePortfolioImportStageAnalytics(nextState, formData);

      return nextState;
    },
    [],
  );
  const [stageState, stageAction, stagePending] = useActionState(
    stageAndMarkAction,
    INITIAL_IMPORT_STATE,
  );

  const applyAndMarkAction = useCallback(
    async (
      previousState: PortfolioImportActionState,
      formData: FormData,
    ): Promise<PortfolioImportActionState> => {
      setLastActionSource('apply');
      setDismissedBatchId(null);

      const nextState = await applyPortfolioImportBatchAction(
        previousState,
        formData,
      );

      capturePortfolioImportApplyAnalytics(nextState, formData);

      return nextState;
    },
    [],
  );
  const [applyState, applyAction, applyPending] = useActionState(
    applyAndMarkAction,
    INITIAL_IMPORT_STATE,
  );
  useActionStateFeedback(applyState);

  const rejectAndResetAction = useCallback(
    async (
      previousState: PortfolioImportActionState,
      formData: FormData,
    ): Promise<PortfolioImportActionState> => {
      setLastActionSource('reject');
      setDismissedBatchId(null);
      const nextState = await rejectPortfolioImportBatchAction(
        previousState,
        formData,
      );

      if (nextState.status === 'success') {
        resetImportDraftFields();
      }

      return nextState;
    },
    [resetImportDraftFields],
  );
  const [rejectState, rejectAction, rejectPending] = useActionState(
    rejectAndResetAction,
    INITIAL_IMPORT_STATE,
  );
  const quotaDialogState =
    lastActionSource === 'apply' ? applyState : stageState;
  const quotaDialog = useBillingQuotaDialogState(quotaDialogState);
  const upgradeReasonKey =
    getBillingQuotaErrorKey(quotaDialogState.message) ?? 'portfolioImports';

  return {
    applyAction,
    applyPending,
    applyState,
    dismissedBatchId,
    lastActionSource,
    rejectAction,
    rejectPending,
    rejectState,
    routerRefresh: router.refresh,
    setDismissedBatchId,
    setLastActionSource,
    setUpgradeDialogOpen: quotaDialog.onOpenChange,
    resetUpgradeDialogDismissal: quotaDialog.resetDismissal,
    stageAction,
    stagePending,
    stageState,
    upgradeDialogOpen: quotaDialog.open,
    upgradeReasonKey,
  };
}

function capturePortfolioImportStageAnalytics(
  state: PortfolioImportActionState,
  formData: FormData,
) {
  const importKind = getAnalyticsImportKind(String(formData.get('kind') ?? ''));

  if (!importKind) {
    return;
  }

  if (state.status === 'success') {
    captureAnalyticsEvent(ANALYTICS_EVENTS.importStarted, {
      import_kind: importKind,
      onboarding_step: ANALYTICS_ONBOARDING_STEPS.import,
      source: ANALYTICS_SOURCES.onboarding,
    });
    return;
  }

  if (state.status === 'error') {
    captureAnalyticsEvent(ANALYTICS_EVENTS.importFailed, {
      error_category: ANALYTICS_ERROR_CATEGORIES.clientValidation,
      import_kind: importKind,
      onboarding_step: ANALYTICS_ONBOARDING_STEPS.import,
      source: ANALYTICS_SOURCES.onboarding,
    });
  }
}

function capturePortfolioImportApplyAnalytics(
  state: PortfolioImportActionState,
  formData: FormData,
) {
  const importKind = getAnalyticsImportKind(String(formData.get('kind') ?? ''));

  if (!importKind) {
    return;
  }

  if (
    state.status === 'success' &&
    (state.batch?.rowStatusCounts.APPLIED ?? 0) > 0
  ) {
    captureAnalyticsEvent(ANALYTICS_EVENTS.importCompleted, {
      import_kind: importKind,
      onboarding_step: ANALYTICS_ONBOARDING_STEPS.import,
      source: ANALYTICS_SOURCES.onboarding,
    });
    captureAnalyticsEvent(ANALYTICS_EVENTS.onboardingStepCompleted, {
      import_kind: importKind,
      onboarding_step: ANALYTICS_ONBOARDING_STEPS.import,
      source: ANALYTICS_SOURCES.onboarding,
    });
    return;
  }

  if (state.status === 'error' || state.batch?.status === 'FAILED') {
    captureAnalyticsEvent(ANALYTICS_EVENTS.importFailed, {
      error_category: ANALYTICS_ERROR_CATEGORIES.unknown,
      import_kind: importKind,
      onboarding_step: ANALYTICS_ONBOARDING_STEPS.import,
      source: ANALYTICS_SOURCES.onboarding,
    });
  }
}

function canStagePortfolioImportCsv({
  csvKindMismatch,
  csvText,
  fileError,
  stagePending,
}: {
  csvKindMismatch: boolean;
  csvText: string;
  fileError: string | null;
  stagePending: boolean;
}) {
  return (
    !stagePending &&
    !csvKindMismatch &&
    !hasPortfolioCsvClientError(csvText, fileError)
  );
}

function hasPortfolioCsvClientError(csvText: string, fileError: string | null) {
  return Boolean(fileError || getPortfolioImportCsvLimitError(csvText));
}

function getCurrentImportState(input: {
  applyState: PortfolioImportActionState;
  lastActionSource: PortfolioImportActionSource;
  rejectState: PortfolioImportActionState;
  stageState: PortfolioImportActionState;
}) {
  if (input.lastActionSource === 'apply') {
    return input.applyState;
  }

  if (input.lastActionSource === 'reject') {
    return input.rejectState;
  }

  return input.stageState;
}

function getVisiblePortfolioImportBatch(input: {
  batch: PortfolioImportActionState['batch'];
  dismissedBatchId: string | null;
  selectedKind: PortfolioImportKind;
}) {
  if (!input.batch || input.batch.kind !== input.selectedKind) {
    return null;
  }

  if (input.batch.id === input.dismissedBatchId) {
    return null;
  }

  return input.batch;
}

function getPortfolioImportDialogHeaderCopy(input: {
  copy: ReturnType<typeof getPortfolioImportCopy>;
  isResultBatch: boolean;
}) {
  if (input.isResultBatch) {
    return {
      description:
        'Les lignes prêtes ont été appliquées. Les éventuelles lignes restantes sont listées ci-dessous.',
      title: 'Import terminé',
    };
  }

  return {
    description: input.copy.description,
    title: input.copy.title,
  };
}

function readCsvFileText(file: File) {
  if ('text' in file && typeof file.text === 'function') {
    return file.text();
  }

  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener('load', () => resolve(String(reader.result ?? '')));
    reader.addEventListener('error', () => reject(reader.error));
    reader.readAsText(file);
  });
}
