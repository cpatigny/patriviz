'use client';

/**
 * @fileoverview Shared account-scoped CSV import wizard.
 */

import { Clipboard, FileDown, Upload } from 'lucide-react';
import {
  type ComponentProps,
  useActionState,
  useMemo,
  useRef,
  useState,
} from 'react';

import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { DialogFormHeader } from '@/components/ui/dialog-form';
import { FormFieldLabel } from '@/components/ui/form-field-label';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { StatusAlert } from '@/components/ui/status-alert';
import { Textarea } from '@/components/ui/textarea';
import {
  PORTFOLIO_IMPORT_KINDS,
  PORTFOLIO_IMPORT_ROW_STATUSES,
  PORTFOLIO_IMPORT_ROW_STATUS_LABELS,
} from '@/lib/constants/portfolio';
import type { PortfolioImportKind } from '@/lib/types/portfolio';
import { cn } from '@/lib/utils';

import {
  applyPortfolioImportBatchAction,
  rejectPortfolioImportBatchAction,
  stagePortfolioImportCsvAction,
  type PortfolioImportActionState,
  type PortfolioImportBatchPreview,
} from '../_actions/portfolio-import-actions';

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

const importKindCopy = {
  [PORTFOLIO_IMPORT_KINDS.valuationsCsv]: {
    description:
      'Collez un CSV Patriviz de valorisations. Les lignes sont vérifiées avant toute écriture.',
    fileName: 'patriviz-valorisations-template.csv',
    template: VALUATIONS_TEMPLATE,
    title: 'Importer des valorisations',
  },
  [PORTFOLIO_IMPORT_KINDS.positionsCsv]: {
    description:
      'Collez un CSV Patriviz de positions. Les doublons par libellé ou ISIN sont bloqués avant création.',
    fileName: 'patriviz-positions-template.csv',
    template:
      'position_label;asset_type;symbol;isin;fund_provider;fund_share_class;notes;scpi_share_price;scpi_withdrawal_price;bond_issuer;bond_nominal_value;bond_coupon_rate;bond_maturity_date;crypto_network;crypto_custody',
    title: 'Importer des positions',
  },
  [PORTFOLIO_IMPORT_KINDS.transactionsCsv]: {
    description: 'Import des opérations bientôt disponible.',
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
  }
>;

type PortfolioImportDialogProps = {
  accountId: string;
  kind?: PortfolioImportKind;
  triggerLabel?: string;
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
  kind = PORTFOLIO_IMPORT_KINDS.valuationsCsv,
  triggerLabel = 'Importer',
  triggerVariant = 'outline',
}: PortfolioImportDialogProps) {
  const [open, setOpen] = useState(false);
  const [csvText, setCsvText] = useState('');
  const csvInputRef = useRef<HTMLTextAreaElement>(null);
  const [stageState, stageAction, stagePending] = useActionState(
    stagePortfolioImportCsvAction,
    INITIAL_IMPORT_STATE,
  );
  const [applyState, applyAction, applyPending] = useActionState(
    applyPortfolioImportBatchAction,
    INITIAL_IMPORT_STATE,
  );
  const [rejectState, rejectAction, rejectPending] = useActionState(
    rejectPortfolioImportBatchAction,
    INITIAL_IMPORT_STATE,
  );
  const copy = importKindCopy[kind];
  const currentState = getCurrentImportState({
    applyState,
    rejectState,
    stageState,
  });
  const currentBatch = currentState.batch;
  const canApply = canApplyPortfolioImportBatch(currentBatch);
  const templateDownloadHref = useMemo(
    () => `data:text/csv;charset=utf-8,${encodeURIComponent(copy.template)}`,
    [copy.template],
  );

  async function copyTemplateToClipboard() {
    await navigator.clipboard.writeText(copy.template);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button type="button" variant={triggerVariant} size="lg">
            <Upload data-icon="inline-start" className="size-4" />
            <span>{triggerLabel}</span>
          </Button>
        }
      />
      <DialogContent className="w-[min(94vw,54rem)]">
        <DialogFormHeader
          label="Import CSV"
          title={copy.title}
          description={copy.description}
        />

        <div className="space-y-5">
          <TemplatePanel
            downloadHref={templateDownloadHref}
            fileName={copy.fileName}
            template={copy.template}
            onCopyTemplate={copyTemplateToClipboard}
          />

          <form action={stageAction} className="space-y-3">
            <input type="hidden" name="accountId" value={accountId} />
            <input type="hidden" name="kind" value={kind} />
            <input type="hidden" name="fileName" value={copy.fileName} />

            <div className="space-y-2">
              <FormFieldLabel htmlFor="portfolio-import-csv-text" required>
                Contenu CSV
              </FormFieldLabel>
              <Textarea
                ref={csvInputRef}
                id="portfolio-import-csv-text"
                name="csvText"
                value={csvText}
                placeholder={copy.template}
                className="min-h-[12rem] font-mono text-xs leading-5"
                onChange={(event) => setCsvText(event.target.value)}
                aria-invalid={
                  currentState.status === 'error' &&
                  currentState.focusField === 'csvText'
                }
              />
            </div>

            <ImportFeedback state={currentState} />

            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                size="lg"
                onClick={() => setOpen(false)}
              >
                Fermer
              </Button>
              <Button type="submit" size="lg" disabled={stagePending}>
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
            importKind={kind}
            rejectAction={rejectAction}
            rejectPending={rejectPending}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}

function canApplyPortfolioImportBatch(
  batch: PortfolioImportBatchPreview | null,
) {
  return Boolean(
    batch && batch.rowStatusCounts.READY > 0 && batch.status === 'STAGED',
  );
}

function ImportBatchReviewSlot({
  accountId,
  applyAction,
  applyPending,
  batch,
  canApply,
  importKind,
  rejectAction,
  rejectPending,
}: {
  accountId: string;
  applyAction: (payload: FormData) => void;
  applyPending: boolean;
  batch: PortfolioImportBatchPreview | null;
  canApply: boolean;
  importKind: PortfolioImportKind;
  rejectAction: (payload: FormData) => void;
  rejectPending: boolean;
}) {
  if (!batch) {
    return null;
  }

  return (
    <>
      <ImportPreview batch={batch} />
      {batch.status === 'STAGED' ? (
        <div className="flex flex-col-reverse gap-3 border-t border-border pt-4 sm:flex-row sm:justify-end">
          <form action={rejectAction}>
            <input type="hidden" name="batchId" value={batch.id} />
            <Button
              type="submit"
              variant="outline"
              size="lg"
              disabled={rejectPending}
            >
              Rejeter l’import
            </Button>
          </form>
          <form action={applyAction}>
            <input type="hidden" name="accountId" value={accountId} />
            <input type="hidden" name="batchId" value={batch.id} />
            <input type="hidden" name="kind" value={importKind} />
            <Button
              type="submit"
              size="lg"
              disabled={!canApply || applyPending}
            >
              {applyPending ? (
                <>
                  <LoadingSpinner />
                  <span>Application...</span>
                </>
              ) : (
                'Appliquer les lignes prêtes'
              )}
            </Button>
          </form>
        </div>
      ) : null}
    </>
  );
}

function TemplatePanel({
  downloadHref,
  fileName,
  template,
  onCopyTemplate,
}: {
  downloadHref: string;
  fileName: string;
  onCopyTemplate: () => void;
  template: string;
}) {
  return (
    <section className="rounded-2xl border border-border bg-muted/35 p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-2">
          <p className="text-sm font-medium text-white">Template attendu</p>
          <pre className="overflow-x-auto rounded-xl border border-border bg-background/60 p-3 text-xs leading-5 text-muted-foreground">
            {template}
          </pre>
        </div>
        <div className="flex shrink-0 gap-2">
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
            render={<a href={downloadHref} download={fileName} />}
            variant="outline"
            size="sm"
          >
            <FileDown data-icon="inline-start" className="size-3.5" />
            Télécharger
          </Button>
        </div>
      </div>
    </section>
  );
}

function ImportFeedback({ state }: { state: PortfolioImportActionState }) {
  if (!state.message || state.status === 'idle') {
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

function ImportPreview({ batch }: { batch: PortfolioImportBatchPreview }) {
  return (
    <section className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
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

      <div className="overflow-hidden rounded-xl border border-border">
        <div className="hidden grid-cols-[5rem_9rem_minmax(0,1fr)] bg-muted/40 px-4 py-3 text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground sm:grid">
          <span>Ligne</span>
          <span>Statut</span>
          <span>Détail</span>
        </div>
        <div className="divide-y divide-border">
          {batch.rows.map((row) => (
            <article
              key={row.id}
              className="grid gap-2 px-4 py-3 text-sm sm:grid-cols-[5rem_9rem_minmax(0,1fr)] sm:items-start"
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
                <p className="truncate font-mono text-xs text-muted-foreground">
                  {formatRawDataPreview(row.rawData)}
                </p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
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
  return (
    <span
      className={cn(
        'rounded-full border px-2.5 py-1 text-xs font-medium',
        tone === 'error' && 'border-red-700/50 bg-red-950/30 text-red-300',
        tone === 'success' &&
          'border-emerald-500/30 bg-emerald-950/30 text-emerald-200',
        tone === 'warning' &&
          'border-app-warning-border bg-app-warning-surface text-app-warning-text',
        tone === 'default' && 'border-border bg-muted text-muted-foreground',
      )}
    >
      {label} {value.toLocaleString('fr-FR')}
    </span>
  );
}

function getCurrentImportState(input: {
  applyState: PortfolioImportActionState;
  rejectState: PortfolioImportActionState;
  stageState: PortfolioImportActionState;
}) {
  if (input.applyState.status !== 'idle') {
    return input.applyState;
  }

  if (input.rejectState.status !== 'idle') {
    return input.rejectState;
  }

  return input.stageState;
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

function formatRawDataPreview(rawData: Record<string, string>) {
  return Object.entries(rawData)
    .map(([key, value]) => `${key}: ${value}`)
    .join(' | ');
}
