'use client';

/**
 * @fileoverview Shared account-scoped CSV import wizard.
 */

import {
  CheckCircle2,
  Clipboard,
  FileDown,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  type ComponentProps,
  type ReactNode,
  type RefObject,
  useActionState,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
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
import { detectPortfolioImportKindFromCsvHeader } from '@/lib/portfolio/imports/portfolio-import-csv';
import {
  PORTFOLIO_IMPORT_KINDS,
  PORTFOLIO_IMPORT_ROW_STATUSES,
  PORTFOLIO_IMPORT_ROW_STATUS_LABELS,
} from '@/lib/constants/portfolio';
import {
  formatFullUtcDate,
  formatMoneyCurrency,
  formatPortfolioQuantity,
} from '@/lib/formatters/money';
import type { PortfolioImportKind } from '@/lib/types/portfolio';
import { cn } from '@/lib/utils';

import {
  applyPortfolioImportBatchAction,
  rejectPortfolioImportBatchAction,
  stagePortfolioImportCsvAction,
  type PortfolioImportActionState,
  type PortfolioImportBatchPreview,
} from '../_actions/portfolio-import-actions';
import { ACCOUNT_DETAIL_SECONDARY_ACTION_CLASS } from './account-detail-section-primitives';

const INITIAL_IMPORT_STATE: PortfolioImportActionState = {
  batch: null,
  focusField: null,
  message: null,
  status: 'idle',
};

const VALUATIONS_TEMPLATE = [
  'date;position_label;isin;symbol;value;currency',
  '2026-05-12;ETF World;FR0014003IY1;CW8;12345,67;EUR',
].join('\n');

type ImportTemplateColumnHelp = {
  column: string;
  description: string;
  required: boolean;
};

const importKindCopy = {
  [PORTFOLIO_IMPORT_KINDS.valuationsCsv]: {
    columns: [
      {
        column: 'date',
        description: 'Date de valorisation au format AAAA-MM-JJ.',
        required: true,
      },
      {
        column: 'position_label',
        description:
          'Nom de la position si vous ne renseignez pas ISIN ou code.',
        required: false,
      },
      {
        column: 'isin',
        description:
          'Identifiant ISIN de la position, recommandé quand disponible.',
        required: false,
      },
      {
        column: 'symbol',
        description: 'Code court de la position, par exemple CW8 ou BTC.',
        required: false,
      },
      {
        column: 'value',
        description:
          'Valeur totale de la position, positive, avec virgule ou point.',
        required: true,
      },
      {
        column: 'currency',
        description: 'Devise du compte, actuellement EUR.',
        required: true,
      },
    ],
    description:
      'Collez un CSV Patriviz de valorisations. Les lignes sont vérifiées avant toute écriture.',
    fileName: 'patriviz-valorisations-template.csv',
    template: VALUATIONS_TEMPLATE,
    title: 'Importer des valorisations',
  },
  [PORTFOLIO_IMPORT_KINDS.positionsCsv]: {
    columns: [
      {
        column: 'position_label',
        description: 'Nom de la position ou du support à créer.',
        required: true,
      },
      {
        column: 'asset_type',
        description:
          'Type de position, par exemple ETF, STOCK, EURO_FUND ou CRYPTO.',
        required: true,
      },
      {
        column: 'symbol',
        description: 'Code court optionnel, par exemple CW8, AI ou BTC.',
        required: false,
      },
      {
        column: 'isin',
        description:
          'Identifiant ISIN optionnel quand le support en possède un.',
        required: false,
      },
      {
        column: 'fund_provider',
        description: 'Gestionnaire du fonds ou du support.',
        required: false,
      },
      {
        column: 'fund_share_class',
        description: 'Part du fonds, si votre relevé la précise.',
        required: false,
      },
      {
        column: 'notes',
        description: 'Note libre affichée uniquement dans la prévisualisation.',
        required: false,
      },
      {
        column: 'scpi_share_price',
        description: 'Prix de part SCPI.',
        required: false,
      },
      {
        column: 'scpi_withdrawal_price',
        description: 'Prix de retrait SCPI.',
        required: false,
      },
      {
        column: 'bond_issuer',
        description: 'Émetteur de l’obligation.',
        required: false,
      },
      {
        column: 'bond_nominal_value',
        description: 'Valeur nominale de l’obligation.',
        required: false,
      },
      {
        column: 'bond_coupon_rate',
        description: 'Taux du coupon obligataire.',
        required: false,
      },
      {
        column: 'bond_maturity_date',
        description: 'Date d’échéance de l’obligation au format AAAA-MM-JJ.',
        required: false,
      },
      {
        column: 'crypto_network',
        description: 'Réseau crypto, par exemple Bitcoin ou Ethereum.',
        required: false,
      },
      {
        column: 'crypto_custody',
        description: 'Lieu de conservation, par exemple wallet ou plateforme.',
        required: false,
      },
    ],
    description:
      'Collez un CSV Patriviz de positions. Les doublons par libellé ou ISIN sont bloqués avant création.',
    fileName: 'patriviz-positions-template.csv',
    template:
      'position_label;asset_type;symbol;isin;fund_provider;fund_share_class;notes;scpi_share_price;scpi_withdrawal_price;bond_issuer;bond_nominal_value;bond_coupon_rate;bond_maturity_date;crypto_network;crypto_custody',
    title: 'Importer des positions',
  },
  [PORTFOLIO_IMPORT_KINDS.transactionsCsv]: {
    columns: [
      {
        column: 'date',
        description: 'Date de l’opération au format AAAA-MM-JJ.',
        required: true,
      },
      {
        column: 'type',
        description:
          'Type d’opération : VERSEMENT, RETRAIT, ACHAT, VENTE, DIVIDENDE, FRAIS ou SOLDE_INITIAL.',
        required: true,
      },
      {
        column: 'position_label',
        description:
          'Nom de la position concernée pour les opérations liées à une position.',
        required: false,
      },
      {
        column: 'isin',
        description: 'Identifiant ISIN pour retrouver la position.',
        required: false,
      },
      {
        column: 'symbol',
        description: 'Code court pour retrouver la position.',
        required: false,
      },
      {
        column: 'quantity',
        description:
          'Quantité achetée, vendue ou utilisée pour un solde initial.',
        required: false,
      },
      {
        column: 'unit_price',
        description:
          'Prix unitaire si vous ne renseignez pas le montant total.',
        required: false,
      },
      {
        column: 'gross_amount',
        description: 'Montant total positif de l’opération.',
        required: false,
      },
      {
        column: 'fees',
        description: 'Frais associés à l’opération.',
        required: false,
      },
      {
        column: 'currency',
        description: 'Devise du compte, actuellement EUR.',
        required: true,
      },
      {
        column: 'description',
        description: 'Texte libre affiché sur l’opération.',
        required: false,
      },
      {
        column: 'external_id',
        description: 'Référence d’import optionnelle pour éviter les doublons.',
        required: false,
      },
    ],
    description:
      'Collez un CSV Patriviz d’opérations. Les versements, retraits, achats, ventes, dividendes et frais sont vérifiés avant création.',
    fileName: 'patriviz-operations-template.csv',
    template:
      'date;type;position_label;isin;symbol;quantity;unit_price;gross_amount;fees;currency;description;external_id',
    title: 'Importer des opérations',
  },
} as const satisfies Record<
  PortfolioImportKind,
  {
    description: string;
    fileName: string;
    template: string;
    title: string;
    columns: readonly ImportTemplateColumnHelp[];
  }
>;

type PortfolioImportDialogProps = {
  accountId: string;
  kind?: PortfolioImportKind;
  triggerClassName?: string;
  triggerLabel?: string;
  triggerPresentation?: 'default' | 'compactSurface';
  triggerVariant?: ComponentProps<typeof Button>['variant'];
};

type PortfolioImportActionSource = 'apply' | 'reject' | 'stage';

/**
 * Renders the CSV import wizard for one account and import template.
 *
 * @param props Account id, import kind, and trigger label.
 * @returns Dialog that stages CSV rows, previews statuses, then applies ready
 * rows.
 */
export function PortfolioImportDialog({
  accountId,
  kind,
  triggerClassName,
  triggerLabel = 'Importer',
  triggerPresentation = 'default',
  triggerVariant = 'outline',
}: PortfolioImportDialogProps) {
  const [open, setOpen] = useState(false);
  const [selectedKind, setSelectedKind] = useState(
    kind ?? PORTFOLIO_IMPORT_KINDS.valuationsCsv,
  );
  const [csvText, setCsvText] = useState('');
  const [fileError, setFileError] = useState<string | null>(null);
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [formResetKey, setFormResetKey] = useState(0);
  const [dismissedBatchId, setDismissedBatchId] = useState<string | null>(null);
  const [lastActionSource, setLastActionSource] =
    useState<PortfolioImportActionSource>('stage');
  const csvInputRef = useRef<HTMLTextAreaElement>(null);
  const previewRef = useRef<HTMLElement>(null);
  const stageAndMarkAction = useCallback(
    async (
      previousState: PortfolioImportActionState,
      formData: FormData,
    ): Promise<PortfolioImportActionState> => {
      setLastActionSource('stage');
      setDismissedBatchId(null);

      return stagePortfolioImportCsvAction(previousState, formData);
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

      return applyPortfolioImportBatchAction(previousState, formData);
    },
    [],
  );
  const [applyState, applyAction, applyPending] = useActionState(
    applyAndMarkAction,
    INITIAL_IMPORT_STATE,
  );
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
        setCsvText('');
        setFileError(null);
        setSelectedFileName(null);
        setFormResetKey((currentKey) => currentKey + 1);
      }

      return nextState;
    },
    [],
  );
  const [rejectState, rejectAction, rejectPending] = useActionState(
    rejectAndResetAction,
    INITIAL_IMPORT_STATE,
  );
  const copy = importKindCopy[selectedKind];
  const detectedCsvKind = useMemo(
    () => detectPortfolioImportKindFromCsvHeader(csvText),
    [csvText],
  );
  const csvKindMismatch =
    Boolean(detectedCsvKind) && detectedCsvKind !== selectedKind;
  const currentState = getCurrentImportState({
    applyState,
    lastActionSource,
    rejectState,
    stageState,
  });
  const currentBatch = getVisiblePortfolioImportBatch({
    batch: currentState.batch,
    dismissedBatchId,
    selectedKind,
  });
  const isResultBatch = currentBatch?.status === 'APPLIED';
  const headerCopy = getPortfolioImportDialogHeaderCopy({
    copy,
    isResultBatch,
  });
  const canApply = canApplyPortfolioImportBatch(currentBatch);
  const canStage = canStagePortfolioImportCsv({
    csvKindMismatch,
    csvText,
    fileError,
    stagePending,
  });
  const isKindLocked = Boolean(kind);
  const templateDownloadHref = useMemo(
    () => `data:text/csv;charset=utf-8,${encodeURIComponent(copy.template)}`,
    [copy.template],
  );

  useEffect(() => {
    if (stageState.status !== 'success' || !currentBatch) {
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
  }, [currentBatch, stageState.status]);

  async function copyTemplateToClipboard() {
    await navigator.clipboard.writeText(copy.template);
  }

  async function loadCsvFile(file: File | null) {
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
  }

  function updateSelectedKind(nextKind: PortfolioImportKind) {
    setSelectedKind(nextKind);
    setCsvText('');
    setFileError(null);
    setSelectedFileName(null);
    setDismissedBatchId(null);
  }

  function applyCsvText(nextText: string) {
    const nextDetectedKind = detectPortfolioImportKindFromCsvHeader(nextText);

    if (!isKindLocked && nextDetectedKind) {
      setSelectedKind(nextDetectedKind);
    }

    setCsvText(nextText);
  }

  function resetImportDraft(batchId: string) {
    setDismissedBatchId(batchId);
    setLastActionSource('stage');
    setCsvText('');
    setFileError(null);
    setSelectedFileName(null);
    setFormResetKey((currentKey) => currentKey + 1);
  }

  return (
    <Dialog disablePointerDismissal open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={renderPortfolioImportTrigger({
          className: triggerClassName,
          label: triggerLabel,
          presentation: triggerPresentation,
          variant: triggerVariant,
        })}
      />
      <DialogContent className="w-[min(94vw,54rem)]">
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
              onClose={() => setOpen(false)}
              onImportAnother={() => resetImportDraft(currentBatch.id)}
            />
          ) : (
            <>
              <TemplatePanel
                columns={copy.columns}
                downloadHref={templateDownloadHref}
                fileName={copy.fileName}
                template={copy.template}
                onCopyTemplate={copyTemplateToClipboard}
              />

              <form action={stageAction} className="space-y-3">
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
                    onSelectedKindChange={updateSelectedKind}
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
                  onCsvTextChange={(nextText) => {
                    setFileError(null);
                    applyCsvText(nextText);
                  }}
                  onFileChange={loadCsvFile}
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
                    onClick={() => setOpen(false)}
                  >
                    Fermer
                  </Button>
                  <Button type="submit" size="lg" disabled={!canStage}>
                    {stagePending ? (
                      <>
                        <LoadingSpinner />
                        <span>Analyse...</span>
                      </>
                    ) : (
                      'Prévisualiser'
                    )}
                  </Button>
                </div>
              </form>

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

function canApplyPortfolioImportBatch(
  batch: PortfolioImportBatchPreview | null,
) {
  return Boolean(
    batch && batch.rowStatusCounts.READY > 0 && batch.status === 'STAGED',
  );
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
            Positions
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

  return (
    <Button
      type="button"
      variant={variant}
      size="lg"
      className={cn('rounded-xl px-4 py-[0.6875rem]', className)}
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
      <div className="space-y-2">
        <FormFieldLabel htmlFor="portfolio-import-csv-file">
          Fichier CSV
        </FormFieldLabel>
        <FileInput
          id="portfolio-import-csv-file"
          accept=".csv,text/csv"
          fileName={fileName}
          onFileChange={onFileChange}
        />
        <p className="text-xs leading-5 text-muted-foreground">
          Le fichier remplit automatiquement le contenu CSV ci-dessous. Vous
          pouvez le relire ou le corriger avant la prévisualisation.
        </p>
        {fileError ? (
          <p className="text-xs leading-5 text-destructive">{fileError}</p>
        ) : null}
      </div>

      <div className="space-y-2">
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
  onClose: () => void;
  onImportAnother: () => void;
}) {
  if (!batch) {
    return null;
  }

  if (batch.status === 'APPLIED') {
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
        <div className="flex flex-col-reverse gap-3 border-t border-border pt-4 sm:flex-row sm:justify-end">
          <form action={rejectAction}>
            <input type="hidden" name="batchId" value={batch.id} />
            <ActionButton
              type="submit"
              variant="destructive"
              disabled={rejectPending}
              iconStart={<Trash2 aria-hidden="true" className="size-4" />}
            >
              Rejeter l’import
            </ActionButton>
          </form>
          <form action={applyAction}>
            <input type="hidden" name="accountId" value={accountId} />
            <input type="hidden" name="batchId" value={batch.id} />
            <input type="hidden" name="kind" value={importKind} />
            <Button
              type="submit"
              size="lg"
              className="rounded-xl px-4 py-[0.6875rem]"
              disabled={!canApply || applyPending}
            >
              {applyPending ? (
                <>
                  <LoadingSpinner />
                  <span>Application...</span>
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
    <section className="rounded-2xl border border-border bg-muted/35 p-4">
      <div className="space-y-3">
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium text-white">Template attendu</p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onCopyTemplate}
              >
                <Clipboard data-icon="inline-start" className="size-3.5" />
                Copier
              </Button>
              <Button
                nativeButton={false}
                render={<a href={downloadHref} download={fileName} />}
                variant="outline"
                size="sm"
              >
                <FileDown data-icon="inline-start" className="size-3.5" />
                Télécharger
              </Button>
            </div>
          </div>
          <pre className="overflow-x-auto rounded-xl border border-border bg-background/60 p-3 text-xs leading-5 text-muted-foreground">
            {template}
          </pre>
          <Accordion className="rounded-xl border border-border bg-background/35">
            <AccordionItem value="columns" className="border-0 px-3">
              <AccordionTrigger className="py-2.5 text-zinc-100 hover:no-underline">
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
                        <p className="min-w-0 break-words font-mono text-xs leading-5 text-zinc-200">
                          {column.column}
                        </p>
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
    state.batch?.id === dismissedBatchId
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
  copy: (typeof importKindCopy)[PortfolioImportKind];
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
    return 'positions';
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
    return `${count} ${pluralizeFrench('position', appliedRows)} ${pluralizeFrench('créée', appliedRows)}.`;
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

function getImportRowDetailItems(
  kind: PortfolioImportKind,
  rawData: Record<string, string>,
) {
  if (kind === PORTFOLIO_IMPORT_KINDS.valuationsCsv) {
    return compactImportDetails([
      createImportDetail(
        'Date',
        formatImportDate(readRawData(rawData, 'date')),
      ),
      createImportDetail('Position', readRawData(rawData, 'position_label')),
      createImportDetail('ISIN', readRawData(rawData, 'isin')),
      createImportDetail('Code', readRawData(rawData, 'symbol')),
      createImportDetail(
        'Valeur',
        formatImportMoney(
          readRawData(rawData, 'value'),
          readRawData(rawData, 'currency'),
        ),
      ),
    ]);
  }

  if (kind === PORTFOLIO_IMPORT_KINDS.positionsCsv) {
    return compactImportDetails([
      createImportDetail('Position', readRawData(rawData, 'position_label')),
      createImportDetail('Type', readRawData(rawData, 'asset_type')),
      createImportDetail('Code', readRawData(rawData, 'symbol')),
      createImportDetail('ISIN', readRawData(rawData, 'isin')),
      createImportDetail('Gestionnaire', readRawData(rawData, 'fund_provider')),
      createImportDetail(
        'Part du fonds',
        readRawData(rawData, 'fund_share_class'),
      ),
      createImportDetail('Notes', readRawData(rawData, 'notes')),
      createImportDetail(
        'Prix de part SCPI',
        formatImportMoney(readRawData(rawData, 'scpi_share_price'), 'EUR'),
      ),
      createImportDetail(
        'Prix de retrait SCPI',
        formatImportMoney(readRawData(rawData, 'scpi_withdrawal_price'), 'EUR'),
      ),
      createImportDetail('Émetteur', readRawData(rawData, 'bond_issuer')),
      createImportDetail(
        'Valeur nominale',
        formatImportMoney(readRawData(rawData, 'bond_nominal_value'), 'EUR'),
      ),
      createImportDetail(
        'Taux du coupon',
        readRawData(rawData, 'bond_coupon_rate'),
      ),
      createImportDetail(
        'Échéance',
        formatImportDate(readRawData(rawData, 'bond_maturity_date')),
      ),
      createImportDetail(
        'Réseau crypto',
        readRawData(rawData, 'crypto_network'),
      ),
      createImportDetail(
        'Lieu de conservation',
        readRawData(rawData, 'crypto_custody'),
      ),
    ]);
  }

  return compactImportDetails([
    createImportDetail('Date', formatImportDate(readRawData(rawData, 'date'))),
    createImportDetail(
      'Type',
      formatImportTransactionType(readRawData(rawData, 'type')),
    ),
    createImportDetail('Position', readRawData(rawData, 'position_label')),
    createImportDetail('ISIN', readRawData(rawData, 'isin')),
    createImportDetail('Code', readRawData(rawData, 'symbol')),
    createImportDetail(
      'Quantité',
      formatImportQuantity(readRawData(rawData, 'quantity')),
    ),
    createImportDetail(
      'Prix unitaire',
      formatImportMoney(
        readRawData(rawData, 'unit_price'),
        readRawData(rawData, 'currency'),
      ),
    ),
    createImportDetail(
      'Montant',
      formatImportMoney(
        readRawData(rawData, 'gross_amount'),
        readRawData(rawData, 'currency'),
      ),
    ),
    createImportDetail(
      'Frais',
      formatImportMoney(
        readRawData(rawData, 'fees'),
        readRawData(rawData, 'currency'),
      ),
    ),
    createImportDetail('Description', readRawData(rawData, 'description')),
    createImportDetail(
      'Référence d’import',
      readRawData(rawData, 'external_id'),
    ),
  ]);
}

function createImportDetail(label: string, value: string | null) {
  return value ? { label, value } : null;
}

function compactImportDetails(
  details: Array<{ label: string; value: string } | null>,
) {
  return details.filter(
    (detail): detail is { label: string; value: string } => detail !== null,
  );
}

function readRawData(rawData: Record<string, string>, key: string) {
  return rawData[key]?.trim() ?? '';
}

function formatImportDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return value || null;
  }

  return formatFullUtcDate(new Date(`${value}T00:00:00.000Z`));
}

function formatImportMoney(value: string, currency: string) {
  const normalizedValue = value.trim().replace(',', '.');

  if (!normalizedValue || !/^\d+(?:\.\d+)?$/.test(normalizedValue)) {
    return value || null;
  }

  return formatMoneyCurrency(normalizedValue, currency || 'EUR');
}

function formatImportQuantity(value: string) {
  const normalizedValue = value.trim().replace(',', '.');

  if (!normalizedValue || !/^\d+(?:\.\d+)?$/.test(normalizedValue)) {
    return value || null;
  }

  return formatPortfolioQuantity(normalizedValue);
}

function formatImportTransactionType(value: string) {
  const transactionTypeLabels: Record<string, string> = {
    ACHAT: 'Achat',
    BUY: 'Achat',
    DIVIDEND: 'Dividende',
    DIVIDENDE: 'Dividende',
    FEE: 'Frais',
    FRAIS: 'Frais',
    RETRAIT: 'Retrait',
    SELL: 'Vente',
    SOLDE_INITIAL: 'Solde initial',
    SOLDEINITIAL: 'Solde initial',
    VENTE: 'Vente',
    VERSEMENT: 'Versement',
  };

  return transactionTypeLabels[value.trim().toUpperCase()] ?? (value || null);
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
