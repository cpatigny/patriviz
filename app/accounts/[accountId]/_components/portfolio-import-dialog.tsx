'use client';

/**
 * @fileoverview Shared account-scoped CSV import wizard.
 */

import {
  CheckCircle2,
  Clipboard,
  FileDown,
  FileText,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  useEffect,
  useRef,
  type ComponentProps,
  type ReactNode,
  type RefObject,
} from 'react';

import { ActionButton } from '@/components/ui/action';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { DialogFormHeader } from '@/components/ui/dialog-form';
import { FileInput } from '@/components/ui/file-input';
import { FormFieldLabel } from '@/components/ui/form-field-label';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { StatusAlert } from '@/components/ui/status-alert';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  countPortfolioImportCsvDataRows,
  getPortfolioImportCsvLimitError,
  getPortfolioImportCsvSizeBytes,
  PORTFOLIO_IMPORT_LIMIT_HELP_TEXT,
  PORTFOLIO_IMPORT_MAX_CSV_BYTES,
} from '@/lib/portfolio/imports/portfolio-import-limits';
import { BILLING_PLANS, type BillingPlan } from '@/lib/billing/billing-plans';
import {
  isBillingQuotaErrorMessage,
  type BillingQuotaErrorKey,
} from '@/lib/billing/billing-quota-messages';
import {
  PORTFOLIO_IMPORT_KINDS,
  PORTFOLIO_IMPORT_ROW_STATUSES,
  PORTFOLIO_IMPORT_ROW_STATUS_LABELS,
} from '@/lib/constants/portfolio';
import type {
  PortfolioAccountKind,
  PortfolioImportKind,
} from '@/lib/types/portfolio';
import { cn } from '@/lib/utils';

import { BillingQuotaUpgradeDialogContent } from '../../billing-quota-upgrade-dialog-content';
import {
  type PortfolioImportActionState,
  type PortfolioImportBatchPreview,
} from '../_actions/portfolio-import-actions';
import { usePortfolioImportWizard } from '../_hooks/use-portfolio-import-wizard';
import { ACCOUNT_DETAIL_SECONDARY_ACTION_CLASS } from './account-detail-section-primitives';
import {
  importKindCopy,
  type ImportTemplateColumnHelp,
} from './portfolio-import-copy';
import { getImportRowDetailItems } from './portfolio-import-row-details';

type PortfolioImportDisplayCopy = {
  columns: readonly ImportTemplateColumnHelp[];
  description: string;
  fileName: string;
  template: string;
  title: string;
};

export type PortfolioImportDialogProps = {
  accountId: string;
  accountKind: PortfolioAccountKind;
  canUsePortfolioImports?: boolean;
  currentPlan?: BillingPlan;
  kind?: PortfolioImportKind;
  positionImportSubjectPlural?: string;
  triggerClassName?: string;
  triggerLabel?: string;
  triggerPresentation?: 'default' | 'compactSurface' | 'primary';
  triggerVariant?: ComponentProps<typeof Button>['variant'];
};

/**
 * Renders the CSV import wizard for one account and import template.
 *
 * @param props Account id, import kind, and trigger label.
 * @returns Dialog that stages CSV rows, previews statuses, then applies ready
 * rows.
 */
export function PortfolioImportDialog({
  accountId,
  accountKind,
  canUsePortfolioImports = true,
  currentPlan = BILLING_PLANS.free,
  kind,
  positionImportSubjectPlural,
  triggerClassName,
  triggerLabel = 'Importer',
  triggerPresentation = 'default',
  triggerVariant = 'outline',
}: PortfolioImportDialogProps) {
  if (!canUsePortfolioImports) {
    return (
      <PortfolioImportUpgradeDialog
        triggerClassName={triggerClassName}
        triggerLabel={triggerLabel}
        triggerPresentation={triggerPresentation}
        triggerVariant={triggerVariant}
        currentPlan={currentPlan}
      />
    );
  }

  return (
    <PortfolioImportWizardDialog
      accountId={accountId}
      accountKind={accountKind}
      currentPlan={currentPlan}
      kind={kind}
      positionImportSubjectPlural={positionImportSubjectPlural}
      triggerClassName={triggerClassName}
      triggerLabel={triggerLabel}
      triggerPresentation={triggerPresentation}
      triggerVariant={triggerVariant}
    />
  );
}

function PortfolioImportWizardDialog({
  accountId,
  accountKind,
  kind,
  positionImportSubjectPlural,
  triggerClassName,
  triggerLabel,
  triggerPresentation,
  triggerVariant,
  currentPlan,
}: Required<
  Pick<
    PortfolioImportDialogProps,
    'accountId' | 'triggerLabel' | 'triggerPresentation' | 'triggerVariant'
  >
> & {
  currentPlan: BillingPlan;
  accountKind: PortfolioAccountKind;
  kind: PortfolioImportKind | undefined;
  positionImportSubjectPlural: string | undefined;
  triggerClassName: string | undefined;
}) {
  const {
    applyAction,
    applyCsvText,
    applyPending,
    canApply,
    canStage,
    copy,
    copyTemplateToClipboard,
    csvInputRef,
    csvText,
    currentBatch,
    currentState,
    detectedCsvKind,
    dismissedBatchId,
    fileError,
    formResetKey,
    isKindLocked,
    isResultBatch,
    loadCsvFile,
    open,
    previewRef,
    rejectAction,
    rejectPending,
    resetUpgradeDialogDismissal,
    resetImportDraft,
    selectedFileName,
    selectedKind,
    setUpgradeDialogOpen,
    setOpen,
    stageAction,
    stagePending,
    templateDownloadHref,
    updateSelectedKind,
    upgradeDialogOpen,
    upgradeReasonKey,
  } = usePortfolioImportWizard({ accountKind, kind });
  const dialogScrollRef = useRef<HTMLDivElement>(null);
  const displayCopy = getDisplayPortfolioImportCopy({
    copy,
    positionImportSubjectPlural,
    selectedKind,
  });
  const headerCopy = getPortfolioImportDialogHeaderCopy({
    copy: displayCopy,
    isResultBatch,
  });
  const csvLimitError = getPortfolioImportCsvLimitError(csvText);
  const hasVisibleImportError =
    currentState.status === 'error' ||
    Boolean(fileError) ||
    Boolean(csvLimitError) ||
    (Boolean(detectedCsvKind) && detectedCsvKind !== selectedKind);

  useEffect(() => {
    if (!open || !hasVisibleImportError) {
      return;
    }

    if (typeof dialogScrollRef.current?.scrollTo !== 'function') {
      return;
    }

    dialogScrollRef.current.scrollTo({
      behavior: 'smooth',
      top: 0,
    });
  }, [hasVisibleImportError, open]);

  return (
    <>
      <Dialog disablePointerDismissal open={open} onOpenChange={setOpen}>
        <DialogTrigger
          render={renderPortfolioImportTrigger({
            className: triggerClassName,
            label: triggerLabel,
            presentation: triggerPresentation,
            variant: triggerVariant,
          })}
        />
        <DialogContent
          className="w-[min(94vw,54rem)]"
          scrollContainerRef={dialogScrollRef}
        >
          <DialogFormHeader
            label="Import CSV"
            title={headerCopy.title}
            description={headerCopy.description}
          />

          <div className="space-y-5">
            {isResultBatch ? (
              <ImportBatchReviewSlot
                accountId={accountId}
                applyAction={applyAction}
                applyPending={applyPending}
                batch={currentBatch}
                canApply={canApply}
                importKind={selectedKind}
                previewRef={previewRef}
                rejectAction={rejectAction}
                rejectPending={rejectPending}
                resetUpgradeDialogDismissal={resetUpgradeDialogDismissal}
                onClose={() => setOpen(false)}
                onImportAnother={() => {
                  if (currentBatch) {
                    resetImportDraft(currentBatch.id);
                  }
                }}
              />
            ) : (
              <>
                <TemplatePanel
                  columns={displayCopy.columns}
                  downloadHref={templateDownloadHref}
                  fileName={displayCopy.fileName}
                  template={displayCopy.template}
                  onCopyTemplate={copyTemplateToClipboard}
                />

                <PortfolioImportStagingForm
                  accountId={accountId}
                  canStage={canStage}
                  copy={displayCopy}
                  csvInputRef={csvInputRef}
                  csvText={csvText}
                  currentState={currentState}
                  detectedCsvKind={detectedCsvKind}
                  dismissedBatchId={dismissedBatchId}
                  fileError={fileError}
                  formResetKey={formResetKey}
                  isKindLocked={isKindLocked}
                  selectedFileName={selectedFileName}
                  selectedKind={selectedKind}
                  stageAction={stageAction}
                  stagePending={stagePending}
                  onClose={() => setOpen(false)}
                  onCsvTextChange={applyCsvText}
                  onFileChange={loadCsvFile}
                  onSelectedKindChange={updateSelectedKind}
                  onSubmit={resetUpgradeDialogDismissal}
                />

                <ImportBatchReviewSlot
                  accountId={accountId}
                  applyAction={applyAction}
                  applyPending={applyPending}
                  batch={currentBatch}
                  canApply={canApply}
                  importKind={selectedKind}
                  previewRef={previewRef}
                  rejectAction={rejectAction}
                  rejectPending={rejectPending}
                  resetUpgradeDialogDismissal={resetUpgradeDialogDismissal}
                  onClose={() => setOpen(false)}
                  onImportAnother={() => {
                    if (currentBatch) {
                      resetImportDraft(currentBatch.id);
                    }
                  }}
                />
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>
      <Dialog open={upgradeDialogOpen} onOpenChange={setUpgradeDialogOpen}>
        <DialogContent>
          <BillingQuotaUpgradeDialogContent
            currentPlan={currentPlan}
            reason={getPortfolioImportUpgradeReason(upgradeReasonKey)}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}

function getPortfolioImportUpgradeReason(
  quotaKey: BillingQuotaErrorKey,
): ComponentProps<typeof BillingQuotaUpgradeDialogContent>['reason'] {
  if (quotaKey === 'positions') {
    return 'positions';
  }

  if (quotaKey === 'transactions') {
    return 'transactions';
  }

  if (quotaKey === 'portfolioImports') {
    return 'portfolioImports';
  }

  return 'valuations';
}

function getDisplayPortfolioImportCopy({
  copy,
  positionImportSubjectPlural,
  selectedKind,
}: {
  copy: PortfolioImportDisplayCopy;
  positionImportSubjectPlural: string | undefined;
  selectedKind: PortfolioImportKind;
}) {
  if (
    selectedKind !== PORTFOLIO_IMPORT_KINDS.positionsCsv ||
    !positionImportSubjectPlural ||
    positionImportSubjectPlural === 'supports'
  ) {
    return copy;
  }

  return {
    ...copy,
    columns: getPositionImportColumnsForSubject({
      columns: copy.columns,
      positionImportSubjectPlural,
    }),
    description: `Collez un CSV Patriviz d'${positionImportSubjectPlural}. Les imports CSV sont inclus avec les plans Essentiel et Pro, et les doublons par libellé ou ISIN sont bloqués avant création.`,
    fileName: `patriviz-${positionImportSubjectPlural}-template.csv`,
    title: `Importer des ${positionImportSubjectPlural}`,
  };
}

function getPositionImportColumnsForSubject({
  columns,
  positionImportSubjectPlural,
}: {
  columns: readonly ImportTemplateColumnHelp[];
  positionImportSubjectPlural: string;
}) {
  if (positionImportSubjectPlural !== 'actifs') {
    return columns;
  }

  return columns.map((column) => {
    if (column.column === 'position_label') {
      return {
        ...column,
        description: "Nom de l'actif à créer.",
      };
    }

    if (column.column === 'asset_type') {
      return {
        ...column,
        description:
          'Type d’actif. Valeurs acceptées : CRYPTO pour un compte crypto.',
      };
    }

    if (column.column === 'isin') {
      return {
        ...column,
        description: "Identifiant ISIN optionnel quand l'actif en possède un.",
      };
    }

    if (column.column === 'fund_provider') {
      return {
        ...column,
        description: "Gestionnaire du fonds ou de l'actif.",
      };
    }

    return column;
  });
}

function getPortfolioImportDialogHeaderCopy({
  copy,
  isResultBatch,
}: {
  copy: PortfolioImportDisplayCopy;
  isResultBatch: boolean;
}) {
  if (isResultBatch) {
    return {
      description:
        'Les lignes prêtes ont été appliquées. Les éventuelles lignes restantes sont listées ci-dessous.',
      title: 'Import terminé',
    };
  }

  return {
    description: copy.description,
    title: copy.title,
  };
}

function PortfolioImportUpgradeDialog({
  triggerClassName,
  triggerLabel,
  triggerPresentation,
  triggerVariant,
  currentPlan,
}: {
  currentPlan: BillingPlan;
  triggerClassName: string | undefined;
  triggerLabel: string | undefined;
  triggerPresentation: PortfolioImportDialogProps['triggerPresentation'];
  triggerVariant: PortfolioImportDialogProps['triggerVariant'];
}) {
  return (
    <Dialog>
      <DialogTrigger
        render={renderPortfolioImportTrigger({
          className: triggerClassName,
          label: triggerLabel ?? 'Importer',
          presentation: triggerPresentation ?? 'default',
          variant: triggerVariant ?? 'outline',
        })}
      />
      <DialogContent>
        <BillingQuotaUpgradeDialogContent
          currentPlan={currentPlan}
          reason="portfolioImports"
        />
      </DialogContent>
    </Dialog>
  );
}

function PortfolioImportKindMismatchAlert({
  detectedKind,
  selectedKind,
}: {
  detectedKind: PortfolioImportKind | null;
  selectedKind: PortfolioImportKind;
}) {
  if (!detectedKind || detectedKind === selectedKind) {
    return null;
  }

  return (
    <StatusAlert
      className="rounded-xl"
      description={`Ce fichier ressemble à un CSV de ${getPortfolioImportKindLabel(detectedKind)}. Sélectionnez le type d’import ${getPortfolioImportKindLabel(detectedKind)} avant de prévisualiser.`}
      variant="error"
    />
  );
}

function PortfolioImportStagingForm({
  accountId,
  canStage,
  copy,
  csvInputRef,
  csvText,
  currentState,
  detectedCsvKind,
  dismissedBatchId,
  fileError,
  formResetKey,
  isKindLocked,
  selectedFileName,
  selectedKind,
  stageAction,
  stagePending,
  onClose,
  onCsvTextChange,
  onFileChange,
  onSelectedKindChange,
  onSubmit,
}: {
  accountId: string;
  canStage: boolean;
  copy: PortfolioImportDisplayCopy;
  csvInputRef: RefObject<HTMLTextAreaElement | null>;
  csvText: string;
  currentState: PortfolioImportActionState;
  detectedCsvKind: PortfolioImportKind | null;
  dismissedBatchId: string | null;
  fileError: string | null;
  formResetKey: number;
  isKindLocked: boolean;
  selectedFileName: string | null;
  selectedKind: PortfolioImportKind;
  stageAction: (payload: FormData) => void;
  stagePending: boolean;
  onClose: () => void;
  onCsvTextChange: (value: string) => void;
  onFileChange: (file: File | null) => void | Promise<void>;
  onSelectedKindChange: (kind: PortfolioImportKind) => void;
  onSubmit: () => void;
}) {
  return (
    <form action={stageAction} className="space-y-3" onSubmit={onSubmit}>
      <input type="hidden" name="accountId" value={accountId} />
      <input type="hidden" name="kind" value={selectedKind} />
      <input
        type="hidden"
        name="fileName"
        value={selectedFileName ?? copy.fileName}
      />

      {!isKindLocked ? (
        <ImportKindField
          selectedKind={selectedKind}
          onSelectedKindChange={onSelectedKindChange}
        />
      ) : null}

      <PortfolioImportCsvInputFields
        key={formResetKey}
        csvInputRef={csvInputRef}
        csvText={csvText}
        fileError={fileError}
        fileName={selectedFileName}
        focusField={currentState.focusField}
        formStatus={currentState.status}
        placeholder={copy.template}
        onCsvTextChange={onCsvTextChange}
        onFileChange={onFileChange}
      />

      <ImportFeedback
        dismissedBatchId={dismissedBatchId}
        state={currentState}
      />
      <PortfolioImportKindMismatchAlert
        detectedKind={detectedCsvKind}
        selectedKind={selectedKind}
      />
      <PortfolioImportCsvLimitAlert csvText={csvText} />

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="outline"
          size="lg"
          className={ACCOUNT_DETAIL_SECONDARY_ACTION_CLASS}
          onClick={onClose}
        >
          Fermer
        </Button>
        <Button
          type="submit"
          size="lg"
          className="h-11 rounded-xl px-4 py-[0.6875rem]"
          disabled={!canStage}
        >
          {stagePending ? (
            <>
              <LoadingSpinner />
              <span>Analyse…</span>
            </>
          ) : (
            'Prévisualiser'
          )}
        </Button>
      </div>
    </form>
  );
}

function ImportKindField({
  onSelectedKindChange,
  selectedKind,
}: {
  onSelectedKindChange: (kind: PortfolioImportKind) => void;
  selectedKind: PortfolioImportKind;
}) {
  return (
    <div className="space-y-2">
      <FormFieldLabel htmlFor="portfolio-import-kind">
        Type d&apos;import
      </FormFieldLabel>
      <Select
        value={selectedKind}
        onValueChange={(value) => {
          if (isPortfolioImportKind(value)) {
            onSelectedKindChange(value);
          }
        }}
      >
        <SelectTrigger
          id="portfolio-import-kind"
          aria-label="Type d'import"
          className="w-full border-border bg-muted px-3.5 text-white hover:bg-app-fill-hover"
          size="lg"
        >
          <SelectValue>
            {importKindCopy[selectedKind].title.replace('Importer des ', '')}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={PORTFOLIO_IMPORT_KINDS.valuationsCsv}>
            Valorisations
          </SelectItem>
          <SelectItem value={PORTFOLIO_IMPORT_KINDS.positionsCsv}>
            Supports
          </SelectItem>
          <SelectItem value={PORTFOLIO_IMPORT_KINDS.transactionsCsv}>
            Opérations
          </SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}

function renderPortfolioImportTrigger({
  className,
  label,
  presentation,
  variant,
}: {
  className: string | undefined;
  label: ReactNode;
  presentation: PortfolioImportDialogProps['triggerPresentation'];
  variant: ComponentProps<typeof Button>['variant'];
}) {
  if (presentation === 'compactSurface') {
    return (
      <ActionButton
        type="button"
        variant="surface"
        size="compact"
        className={className}
        iconStart={<Upload aria-hidden="true" className="size-4" />}
      >
        {label}
      </ActionButton>
    );
  }

  if (presentation === 'primary') {
    return (
      <ActionButton
        type="button"
        variant="primary"
        className={cn('w-full sm:w-auto', className)}
        iconStart={<Upload aria-hidden="true" className="size-4" />}
      >
        {label}
      </ActionButton>
    );
  }

  return (
    <Button
      type="button"
      variant={variant}
      size="lg"
      className={cn(ACCOUNT_DETAIL_SECONDARY_ACTION_CLASS, className)}
    >
      <Upload data-icon="inline-start" className="size-4" />
      <span>{label}</span>
    </Button>
  );
}

function PortfolioImportCsvInputFields({
  csvInputRef,
  csvText,
  fileError,
  fileName,
  focusField,
  formStatus,
  onCsvTextChange,
  onFileChange,
  placeholder,
}: {
  csvInputRef: RefObject<HTMLTextAreaElement | null>;
  csvText: string;
  fileError: string | null;
  fileName: string | null;
  focusField: PortfolioImportActionState['focusField'];
  formStatus: PortfolioImportActionState['status'];
  onCsvTextChange: (value: string) => void;
  onFileChange: (file: File | null) => void | Promise<void>;
  placeholder: string;
}) {
  const csvLimitError = getPortfolioImportCsvLimitError(csvText);
  const csvDataRowCount = countPortfolioImportCsvDataRows(csvText);
  const csvSizeKilobytes = Math.ceil(
    getPortfolioImportCsvSizeBytes(csvText) / 1024,
  );

  return (
    <>
      <div className="rounded-2xl border border-dashed border-app-divider-accent-soft bg-app-accent-muted/20 px-4 py-4">
        <FormFieldLabel htmlFor="portfolio-import-csv-file">
          Fichier CSV à déposer
        </FormFieldLabel>
        <FileInput
          id="portfolio-import-csv-file"
          accept=".csv,text/csv"
          className="mt-2"
          fileName={fileName}
          onFileChange={onFileChange}
        />
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Le fichier remplit automatiquement la zone CSV. Vous pouvez ensuite
          relire ou corriger le contenu avant la prévisualisation.
        </p>
        {fileError ? (
          <p className="text-xs leading-5 text-destructive">{fileError}</p>
        ) : null}
      </div>

      <details className="group rounded-xl border border-border/70 bg-app-surface-raised/35 px-3 py-2">
        <summary className="cursor-pointer text-sm font-medium text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring">
          Coller ou corriger le CSV manuellement
        </summary>
        <div className="mt-3 space-y-2">
          <FormFieldLabel htmlFor="portfolio-import-csv-text" required>
            Contenu CSV à prévisualiser
          </FormFieldLabel>
          <Textarea
            ref={csvInputRef}
            id="portfolio-import-csv-text"
            name="csvText"
            value={csvText}
            placeholder={placeholder}
            className="min-h-[12rem] font-mono text-xs leading-5"
            maxLength={PORTFOLIO_IMPORT_MAX_CSV_BYTES}
            onChange={(event) => onCsvTextChange(event.target.value)}
            aria-invalid={
              Boolean(csvLimitError) ||
              (formStatus === 'error' && focusField === 'csvText')
            }
          />
          <p className="text-xs leading-5 text-muted-foreground">
            {PORTFOLIO_IMPORT_LIMIT_HELP_TEXT} {csvDataRowCount} ligne
            {csvDataRowCount > 1 ? 's' : ''}, {csvSizeKilobytes} Ko saisi
            {csvSizeKilobytes > 1 ? 's' : ''}.
          </p>
        </div>
      </details>
    </>
  );
}

function PortfolioImportCsvLimitAlert({ csvText }: { csvText: string }) {
  const csvLimitError = getPortfolioImportCsvLimitError(csvText);

  if (!csvLimitError) {
    return null;
  }

  return (
    <StatusAlert
      className="rounded-xl"
      description={csvLimitError}
      variant="error"
    />
  );
}

function ImportBatchReviewSlot({
  accountId,
  applyAction,
  applyPending,
  batch,
  canApply,
  importKind,
  previewRef,
  rejectAction,
  rejectPending,
  resetUpgradeDialogDismissal,
  onClose,
  onImportAnother,
}: {
  accountId: string;
  applyAction: (payload: FormData) => void;
  applyPending: boolean;
  batch: PortfolioImportBatchPreview | null;
  canApply: boolean;
  importKind: PortfolioImportKind;
  previewRef: RefObject<HTMLElement | null>;
  rejectAction: (payload: FormData) => void;
  rejectPending: boolean;
  resetUpgradeDialogDismissal: () => void;
  onClose: () => void;
  onImportAnother: () => void;
}) {
  if (!batch) {
    return null;
  }

  if (isAppliedPortfolioImportResultBatch(batch)) {
    return (
      <ImportResult
        batch={batch}
        importKind={importKind}
        ref={previewRef}
        onClose={onClose}
        onImportAnother={onImportAnother}
      />
    );
  }

  return (
    <>
      <ImportPreview ref={previewRef} batch={batch} />
      {batch.status === 'STAGED' ? (
        <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
          <form action={rejectAction} className="w-full sm:w-auto">
            <input type="hidden" name="batchId" value={batch.id} />
            <ActionButton
              type="submit"
              variant="destructive"
              className="w-full sm:w-auto"
              disabled={rejectPending}
              iconStart={<Trash2 aria-hidden="true" className="size-4" />}
            >
              Rejeter l’import
            </ActionButton>
          </form>
          <form
            action={applyAction}
            className="w-full sm:w-auto"
            onSubmit={resetUpgradeDialogDismissal}
          >
            <input type="hidden" name="accountId" value={accountId} />
            <input type="hidden" name="batchId" value={batch.id} />
            <input type="hidden" name="kind" value={importKind} />
            <Button
              type="submit"
              size="lg"
              className="h-11 w-full rounded-xl px-4 py-[0.6875rem] sm:w-auto"
              disabled={!canApply || applyPending}
            >
              {applyPending ? (
                <>
                  <LoadingSpinner />
                  <span>Application…</span>
                </>
              ) : (
                'Appliquer l’import'
              )}
            </Button>
          </form>
        </div>
      ) : null}
    </>
  );
}

function isAppliedPortfolioImportResultBatch(
  batch: PortfolioImportBatchPreview,
) {
  return batch.status === 'APPLIED' || batch.status === 'FAILED';
}

function TemplatePanel({
  columns,
  downloadHref,
  fileName,
  template,
  onCopyTemplate,
}: {
  columns: readonly ImportTemplateColumnHelp[];
  downloadHref: string;
  fileName: string;
  onCopyTemplate: () => void;
  template: string;
}) {
  return (
    <section className="rounded-2xl border border-border bg-app-surface-raised/45 p-4">
      <div className="space-y-3">
        <div className="min-w-0 flex-1 space-y-2">
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start">
            <div className="min-w-0 space-y-2">
              <div className="inline-flex size-9 items-center justify-center rounded-xl border border-app-divider-accent-soft bg-app-accent-muted text-app-accent-soft">
                <FileText aria-hidden="true" className="size-4" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-foreground">
                  Format du fichier
                </h3>
                <p className="text-sm leading-6 text-muted-foreground">
                  Utilisez le modèle Patriviz pour conserver les colonnes dans
                  le bon ordre. Remplacez les lignes fictives d’exemple par vos
                  données, puis déposez le fichier rempli à l’étape suivante.
                </p>
              </div>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row lg:justify-end">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="justify-center"
                onClick={onCopyTemplate}
              >
                <Clipboard data-icon="inline-start" className="size-3.5" />
                Copier le modèle
              </Button>
              <Button
                nativeButton={false}
                render={<a href={downloadHref} download={fileName} />}
                variant="outline"
                size="sm"
                className="justify-center"
              >
                <FileDown data-icon="inline-start" className="size-3.5" />
                Télécharger le modèle
              </Button>
            </div>
          </div>
          <pre className="overflow-x-auto rounded-xl border border-border/70 bg-background/60 p-3 text-xs leading-5 text-muted-foreground">
            {template}
          </pre>
          <Accordion className="rounded-xl border border-border bg-background/35">
            <AccordionItem value="columns" className="border-0 px-3">
              <AccordionTrigger className="py-2.5 text-foreground hover:no-underline">
                Colonnes attendues
              </AccordionTrigger>
              <AccordionContent className="pb-3">
                <Table
                  containerClassName="hidden rounded-xl border-border/70 bg-card/50 sm:block"
                  className="table-fixed"
                >
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[32%] whitespace-normal">
                        Colonne
                      </TableHead>
                      <TableHead className="w-[22%] whitespace-normal">
                        Statut
                      </TableHead>
                      <TableHead>Description</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {columns.map((column) => (
                      <TableRow key={column.column}>
                        <TableCell className="px-4 py-3 font-mono text-xs text-zinc-200">
                          {column.column}
                        </TableCell>
                        <TableCell className="px-4 py-3 text-xs text-muted-foreground">
                          {column.required ? 'Requis' : 'Optionnel'}
                        </TableCell>
                        <TableCell className="px-4 py-3 text-xs leading-5 whitespace-normal text-muted-foreground">
                          {column.description}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <div className="grid gap-2 sm:hidden">
                  {columns.map((column) => (
                    <article
                      key={column.column}
                      className="rounded-xl border border-border/70 bg-card/50 px-3 py-2"
                    >
                      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                        <span className="block min-w-0 break-words font-mono text-xs leading-5 text-zinc-200">
                          {column.column}
                        </span>
                        <span className="inline-flex min-h-5 items-center rounded-full border border-border bg-muted px-2 text-[0.6875rem] font-medium leading-none text-muted-foreground">
                          {column.required ? 'Requis' : 'Optionnel'}
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-5 text-muted-foreground">
                        {column.description}
                      </p>
                    </article>
                  ))}
                </div>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </div>
      </div>
    </section>
  );
}

function ImportFeedback({
  dismissedBatchId,
  state,
}: {
  dismissedBatchId: string | null;
  state: PortfolioImportActionState;
}) {
  if (
    !state.message ||
    state.status === 'idle' ||
    state.batch?.status === 'APPLIED' ||
    state.batch?.id === dismissedBatchId ||
    isBillingQuotaErrorMessage(state.message)
  ) {
    return null;
  }

  return (
    <StatusAlert
      className="rounded-xl"
      description={state.message}
      variant={state.status === 'error' ? 'error' : 'success'}
    />
  );
}

function ImportPreview({
  batch,
  ref,
}: {
  batch: PortfolioImportBatchPreview;
  ref: RefObject<HTMLElement | null>;
}) {
  return (
    <section
      ref={ref}
      className="scroll-mt-4 space-y-3 rounded-2xl border border-border bg-card p-4"
    >
      <div className="space-y-3">
        <div>
          <p className="text-sm font-medium text-white">Prévisualisation</p>
          <p className="text-sm text-muted-foreground">
            {batch.rowCount.toLocaleString('fr-FR')} ligne(s) analysée(s).
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <StatusPill label="Prêtes" value={batch.rowStatusCounts.READY} />
          <StatusPill
            label="À résoudre"
            value={batch.rowStatusCounts.NEEDS_RESOLUTION}
            tone="warning"
          />
          <StatusPill
            label="Erreurs"
            value={batch.rowStatusCounts.ERROR}
            tone="error"
          />
          <StatusPill label="Ignorées" value={batch.rowStatusCounts.IGNORED} />
          <StatusPill
            label="Appliquées"
            value={batch.rowStatusCounts.APPLIED}
            tone="success"
          />
        </div>
      </div>

      <ImportRowsTable kind={batch.kind} rows={batch.rows} />
    </section>
  );
}

function ImportResult({
  batch,
  importKind,
  onClose,
  onImportAnother,
  ref,
}: {
  batch: PortfolioImportBatchPreview;
  importKind: PortfolioImportKind;
  onClose: () => void;
  onImportAnother: () => void;
  ref: RefObject<HTMLElement | null>;
}) {
  const appliedRows = batch.rowStatusCounts.APPLIED;
  const unresolvedRows = batch.rowCount - appliedRows;
  const unresolvedPreviewRows = batch.rows.filter(
    (row) => row.status !== PORTFOLIO_IMPORT_ROW_STATUSES.applied,
  );

  return (
    <section
      ref={ref}
      className="mt-2 scroll-mt-4 space-y-4 rounded-2xl border border-emerald-500/30 bg-emerald-950/20 p-4"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-emerald-200">
            <CheckCircle2 aria-hidden="true" className="size-5" />
            <p className="text-sm font-medium text-white">Résumé de l’import</p>
          </div>
          <p className="text-sm leading-6 text-muted-foreground">
            {getPortfolioImportAppliedSummary(importKind, appliedRows)}
          </p>
          {unresolvedRows > 0 ? (
            <p className="text-sm leading-6 text-app-warning-text">
              {getUnappliedImportRowsSummary(unresolvedRows)}
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2">
          <StatusPill label="Appliquées" value={appliedRows} tone="success" />
          {unresolvedRows > 0 ? (
            <StatusPill
              label="Non appliquées"
              value={unresolvedRows}
              tone="warning"
            />
          ) : null}
        </div>
      </div>

      {unresolvedPreviewRows.length > 0 ? (
        <div className="space-y-2">
          <p className="text-sm font-medium text-white">
            Lignes non appliquées
          </p>
          <ImportRowsTable kind={batch.kind} rows={unresolvedPreviewRows} />
        </div>
      ) : null}

      <div className="flex flex-col-reverse gap-3 border-t border-emerald-500/20 pt-4 sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="outline"
          size="lg"
          className={ACCOUNT_DETAIL_SECONDARY_ACTION_CLASS}
          onClick={onImportAnother}
        >
          <RotateCcw data-icon="inline-start" className="size-4" />
          Importer un autre fichier
        </Button>
        <Button type="button" size="lg" onClick={onClose}>
          Voir les {getPortfolioImportKindLabel(importKind)}
        </Button>
      </div>
    </section>
  );
}

function ImportRowsTable({
  kind,
  rows,
}: {
  kind: PortfolioImportKind;
  rows: readonly PortfolioImportBatchPreview['rows'][number][];
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-border">
      <div className="hidden grid-cols-[5rem_9rem_minmax(0,1fr)] items-center bg-muted/40 px-4 py-3 text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground sm:grid">
        <span>Ligne</span>
        <span>Statut</span>
        <span>Détail</span>
      </div>
      <div className="divide-y divide-border">
        {rows.map((row) => (
          <article
            key={row.id}
            className="grid gap-y-2 px-4 py-3 text-sm sm:grid-cols-[5rem_9rem_minmax(0,1fr)] sm:items-center"
          >
            <span className="font-mono text-muted-foreground">
              #{row.rowIndex}
            </span>
            <span
              className={cn(
                'text-xs font-medium uppercase tracking-[0.12em]',
                getRowStatusClassName(row.status),
              )}
            >
              {PORTFOLIO_IMPORT_ROW_STATUS_LABELS[row.status]}
            </span>
            <div className="min-w-0 space-y-1">
              {row.errorMessage ? (
                <p className="text-red-300">{row.errorMessage}</p>
              ) : null}
              <ImportRowDetails kind={kind} rawData={row.rawData} />
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

function StatusPill({
  label,
  tone = 'default',
  value,
}: {
  label: string;
  tone?: 'default' | 'error' | 'success' | 'warning';
  value: number;
}) {
  const toneClassNames = {
    default: {
      pill: 'border-border bg-muted text-muted-foreground',
      value: 'bg-border/70 text-white',
    },
    error: {
      pill: 'border-red-700/50 bg-red-950/30 text-red-300',
      value: 'bg-red-500/20 text-red-100',
    },
    success: {
      pill: 'border-emerald-500/30 bg-emerald-950/30 text-emerald-200',
      value: 'bg-emerald-500/20 text-emerald-50',
    },
    warning: {
      pill: 'border-app-warning-border bg-app-warning-surface text-app-warning-text',
      value: 'bg-app-warning-border/25 text-app-warning-text',
    },
  } as const;

  return (
    <span
      aria-label={`${label} ${value.toLocaleString('fr-FR')}`}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border py-1 pl-2.5 pr-1 text-xs font-medium',
        toneClassNames[tone].pill,
      )}
    >
      <span>{label}</span>
      <span
        className={cn(
          'min-w-[1.375rem] rounded-full px-1.5 py-0.5 text-center text-[0.6875rem] leading-none',
          toneClassNames[tone].value,
        )}
      >
        {value.toLocaleString('fr-FR')}
      </span>
    </span>
  );
}

function isPortfolioImportKind(
  value: string | null,
): value is PortfolioImportKind {
  return (
    value === PORTFOLIO_IMPORT_KINDS.valuationsCsv ||
    value === PORTFOLIO_IMPORT_KINDS.positionsCsv ||
    value === PORTFOLIO_IMPORT_KINDS.transactionsCsv
  );
}

function getPortfolioImportKindLabel(kind: PortfolioImportKind) {
  if (kind === PORTFOLIO_IMPORT_KINDS.positionsCsv) {
    return 'supports';
  }

  if (kind === PORTFOLIO_IMPORT_KINDS.transactionsCsv) {
    return 'opérations';
  }

  return 'valorisations';
}

function getPortfolioImportAppliedSummary(
  kind: PortfolioImportKind,
  appliedRows: number,
) {
  const count = appliedRows.toLocaleString('fr-FR');

  if (kind === PORTFOLIO_IMPORT_KINDS.positionsCsv) {
    return `${count} ${pluralizeFrench('support', appliedRows)} ${pluralizeFrench('créé', appliedRows)}.`;
  }

  if (kind === PORTFOLIO_IMPORT_KINDS.transactionsCsv) {
    return `${count} ${pluralizeFrench('opération', appliedRows)} ${pluralizeFrench('créée', appliedRows)}.`;
  }

  return `${count} ${pluralizeFrench('valorisation', appliedRows)} ${pluralizeFrench('ajoutée', appliedRows)} ou ${pluralizeFrench('mise', appliedRows)} à jour.`;
}

function getUnappliedImportRowsSummary(rowCount: number) {
  return `${rowCount.toLocaleString('fr-FR')} ${pluralizeFrench('ligne', rowCount)} non ${pluralizeFrench('appliquée', rowCount)}. Corrigez-${rowCount > 1 ? 'les' : 'la'} puis relancez un import si nécessaire.`;
}

function pluralizeFrench(word: string, count: number) {
  return count > 1 ? `${word}s` : word;
}

function getRowStatusClassName(
  status: PortfolioImportBatchPreview['rows'][number]['status'],
) {
  if (status === PORTFOLIO_IMPORT_ROW_STATUSES.error) {
    return 'text-red-300';
  }

  if (status === PORTFOLIO_IMPORT_ROW_STATUSES.needsResolution) {
    return 'text-app-warning-text';
  }

  if (status === PORTFOLIO_IMPORT_ROW_STATUSES.applied) {
    return 'text-emerald-300';
  }

  return 'text-muted-foreground';
}

function ImportRowDetails({
  kind,
  rawData,
}: {
  kind: PortfolioImportKind;
  rawData: Record<string, string>;
}) {
  const details = getImportRowDetailItems(kind, rawData);

  if (details.length === 0) {
    return (
      <p className="text-xs leading-5 text-muted-foreground">
        Aucune donnée lisible sur cette ligne.
      </p>
    );
  }

  return (
    <dl className="flex flex-wrap gap-x-3 gap-y-1 text-xs leading-5 text-muted-foreground">
      {details.map((detail) => (
        <div key={detail.label} className="inline-flex min-w-0 gap-1">
          <dt className="shrink-0 text-app-text-subtle">{detail.label}</dt>
          <dd className="min-w-0 break-words text-zinc-200">{detail.value}</dd>
        </div>
      ))}
    </dl>
  );
}
