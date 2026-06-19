'use client';

/**
 * @fileoverview Account-level fiscal import staging and apply controls.
 */

import { useActionState, useState } from 'react';
import { FileText, FileUp, Play, XCircle } from 'lucide-react';

import { ActionButton } from '@/components/ui/action';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { FileInput } from '@/components/ui/file-input';
import { FormFieldLabel } from '@/components/ui/form-field-label';
import { Input } from '@/components/ui/input';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { PaginationControl } from '@/components/ui/pagination';
import { StatusAlert } from '@/components/ui/status-alert';
import { Textarea } from '@/components/ui/textarea';
import { BILLING_PLANS, type BillingPlan } from '@/lib/billing/billing-plans';
import { isBillingQuotaErrorMessage } from '@/lib/billing/billing-quota-messages';
import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
import { useActionStateFeedback } from '@/lib/hooks/use-action-state-feedback';
import {
  countPortfolioTaxImportCsvDataRows,
  getPortfolioTaxImportCsvLimitError,
  getPortfolioTaxImportCsvSizeBytes,
  PORTFOLIO_TAX_IMPORT_LIMIT_HELP_TEXT,
  PORTFOLIO_TAX_IMPORT_MAX_CSV_BYTES,
} from '@/lib/portfolio/tax/imports/portfolio-tax-import-limits';
import type {
  PortfolioAccountSummary,
  PortfolioTaxImportStatus,
} from '@/lib/types/portfolio';
import type {
  PortfolioTaxImportBatchWithRows,
  PortfolioTaxImportRowSummary,
} from '@/lib/portfolio/tax/imports/portfolio-tax-import-repository';

import {
  applyPortfolioTaxImportBatchAction,
  rejectPortfolioTaxImportBatchAction,
  rejectPortfolioTaxImportRowAction,
  type PortfolioTaxImportFormState,
  stageBrokerageTaxImportCsvAction,
  stageCryptoTaxImportCsvAction,
  stageEmployeeSavingsTaxImportCsvAction,
  stageLifeInsuranceTaxImportCsvAction,
} from '../_actions/tax-import-actions';
import {
  formatTaxImportFiscalDetails,
  formatTaxImportKind,
  formatTaxImportOperation,
  formatTaxImportRowStatus,
  formatTaxImportStatus,
  hasOnlyReadyOrIgnoredTaxImportRows,
  hasReadyTaxImportRows,
  readNormalizedImportData,
  summarizeTaxImportRowStatuses,
  TAX_IMPORT_ROW_STATUS_SUMMARY_ITEMS,
  type TaxImportRowStatusCounts,
} from './account-tax-import-display-helpers';
import { BillingQuotaUpgradeDialogContent } from '../../billing-quota-upgrade-dialog-content';
import { useBillingQuotaDialogState } from '../../use-billing-quota-dialog-state';

const INITIAL_TAX_IMPORT_FORM_STATE: PortfolioTaxImportFormState = {
  message: null,
  status: 'idle',
};

type AccountTaxImportCardProps = {
  account: Pick<PortfolioAccountSummary, 'id' | 'kind'>;
  currentPlan?: BillingPlan;
  importBatches: readonly PortfolioTaxImportBatchWithRows[];
  onImportBatchPageChange?: ((page: number) => void) | undefined;
  onImportStaged?: (() => void) | undefined;
  pagination?:
    | {
        currentPage: number;
        pageCount: number;
        totalCount: number;
      }
    | undefined;
  readOnly: boolean;
};

type TaxImportFormAction = (
  previousState: PortfolioTaxImportFormState,
  formData: FormData,
) => Promise<PortfolioTaxImportFormState>;

type TaxImportConfig = {
  action: TaxImportFormAction;
  csvLabel: string;
  description: string;
  exampleCsv: string;
  expectedData: string;
  placeholder: string;
  title: string;
  typeHelp: string;
};

/**
 * Renders fiscal import staging controls for account types that support it.
 *
 * @param props Account, read-only flag, and recent import batches.
 * @returns Import card for supported account types, otherwise null.
 */
export function AccountTaxImportCard({
  account,
  currentPlan = BILLING_PLANS.free,
  importBatches,
  onImportBatchPageChange,
  pagination,
  readOnly,
}: AccountTaxImportCardProps) {
  const config = getTaxImportConfig(account.kind);

  if (!config) {
    return null;
  }

  return (
    <Card id="tax-imports" className="scroll-mt-24 px-6 py-6">
      <AccountTaxImportContent
        account={account}
        currentPlan={currentPlan}
        importBatches={importBatches}
        onImportBatchPageChange={onImportBatchPageChange}
        pagination={pagination}
        readOnly={readOnly}
        showHeader
      />
    </Card>
  );
}

/**
 * Renders fiscal import controls without an outer card, for embedding inside
 * the account fiscal-history accordion.
 *
 * @param props Account, read-only flag, recent import batches, and header mode.
 * @returns Import form and staged batch list, or null for unsupported accounts.
 */
export function AccountTaxImportContent({
  account,
  currentPlan = BILLING_PLANS.free,
  importBatches,
  onImportBatchPageChange,
  onImportStaged,
  pagination,
  readOnly,
  showHeader = false,
}: AccountTaxImportCardProps & {
  showHeader?: boolean | undefined;
}) {
  const config = getTaxImportConfig(account.kind);

  if (!config) {
    return null;
  }

  return (
    <div className="space-y-5">
      {showHeader ? (
        <div className="space-y-2">
          <CardLabel>Import fiscal</CardLabel>
          <CardTitle size="lg">{config.title}</CardTitle>
          <CardDescription>{config.description}</CardDescription>
        </div>
      ) : (
        <p className="text-sm leading-6 text-muted-foreground">
          {config.description}
        </p>
      )}

      {readOnly ? null : (
        <TaxImportForm
          accountId={account.id}
          config={config}
          currentPlan={currentPlan}
          onImportStaged={onImportStaged}
        />
      )}

      <TaxImportBatchList
        accountId={account.id}
        currentPlan={currentPlan}
        importBatches={importBatches}
        onPageChange={onImportBatchPageChange}
        pagination={pagination}
        readOnly={readOnly}
      />
    </div>
  );
}

function TaxImportForm({
  accountId,
  config,
  currentPlan,
  onImportStaged,
}: {
  accountId: string;
  config: TaxImportConfig;
  currentPlan: BillingPlan;
  onImportStaged?: (() => void) | undefined;
}) {
  const [fileError, setFileError] = useState<string | null>(null);
  const [fileName, setFileName] = useState('');
  const [csvText, setCsvText] = useState('');
  const [state, formAction, pending] = useActionState(
    async (
      previousState: PortfolioTaxImportFormState,
      formData: FormData,
    ): Promise<PortfolioTaxImportFormState> => {
      return config.action(previousState, formData);
    },
    INITIAL_TAX_IMPORT_FORM_STATE,
  );
  const quotaDialog = useBillingQuotaDialogState(state);
  const csvLimitError = getPortfolioTaxImportCsvLimitError(csvText);
  const csvDataRowCount = countPortfolioTaxImportCsvDataRows(csvText);
  const csvSizeKilobytes = Math.ceil(
    getPortfolioTaxImportCsvSizeBytes(csvText) / 1024,
  );

  useActionStateFeedback(state, {
    onSuccess: () => {
      queueMicrotask(() => {
        setCsvText('');
        setFileError(null);
        setFileName('');
      });
      onImportStaged?.();
    },
  });

  async function loadTaxCsvFile(file: File | null) {
    if (!file) {
      return;
    }

    setFileName(file.name);

    if (file.size > PORTFOLIO_TAX_IMPORT_MAX_CSV_BYTES) {
      setFileError('Le fichier CSV dépasse la taille maximale autorisée.');
      return;
    }

    setFileError(null);
    setCsvText(await readCsvFileText(file));
  }

  return (
    <>
      <form
        action={formAction}
        className="grid gap-4 lg:grid-cols-2"
        onSubmit={quotaDialog.resetDismissal}
      >
        <TaxImportPurposePanel expectedData={config.expectedData} />
        <input type="hidden" name="accountId" value={accountId} />
        <TaxImportFileFields
          disabled={pending}
          fileError={fileError}
          fileName={fileName}
          onFileChange={loadTaxCsvFile}
          onFileNameChange={setFileName}
        />
        <TaxImportCsvTextField
          config={config}
          csvDataRowCount={csvDataRowCount}
          csvSizeKilobytes={csvSizeKilobytes}
          csvText={csvText}
          disabled={pending}
          onCsvTextChange={(nextText) => {
            setFileError(null);
            setCsvText(nextText);
          }}
        />
        <TaxImportAlerts csvLimitError={csvLimitError} state={state} />
        <TaxImportSubmitButton
          csvLimitError={csvLimitError}
          fileError={fileError}
          pending={pending}
        />
      </form>

      <Dialog open={quotaDialog.open} onOpenChange={quotaDialog.onOpenChange}>
        <DialogContent>
          <BillingQuotaUpgradeDialogContent
            currentPlan={currentPlan}
            reason="taxImports"
          />
        </DialogContent>
      </Dialog>
    </>
  );
}

function TaxImportPurposePanel({ expectedData }: { expectedData: string }) {
  return (
    <div className="rounded-xl border border-border/70 bg-app-surface-raised/45 px-4 py-3 lg:col-span-2">
      <p className="text-sm font-medium text-foreground">
        À quoi sert cet import ?
      </p>
      <p className="mt-1 text-sm leading-6 text-muted-foreground">
        Inclus avec les plans Essentiel et Pro, il complète l’historique fiscal
        utilisé pour les estimations : {expectedData}. Ce n’est pas un import de
        valorisations ou d’opérations de portefeuille. Les lignes sont d’abord
        préparées pour revue : aucune donnée fiscale n’est appliquée tant que
        vous ne cliquez pas sur Appliquer.
      </p>
    </div>
  );
}

function TaxImportFileFields({
  disabled,
  fileError,
  fileName,
  onFileChange,
  onFileNameChange,
}: {
  disabled: boolean;
  fileError: string | null;
  fileName: string;
  onFileChange: (file: File | null) => void | Promise<void>;
  onFileNameChange: (value: string) => void;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-app-divider-accent-soft bg-app-accent-muted/20 px-4 py-4 lg:col-span-2">
      <div className="flex items-start gap-3">
        <div className="mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-app-divider-accent-soft bg-app-accent-muted text-app-accent-soft">
          <FileText aria-hidden="true" className="size-4" />
        </div>
        <div className="min-w-0 flex-1 space-y-4">
          <div>
            <FormFieldLabel htmlFor="tax-import-csv-file" optional>
              Fichier CSV à déposer
            </FormFieldLabel>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              Le fichier remplit automatiquement la zone CSV. Vous pouvez
              ensuite relire ou corriger le contenu avant de préparer l’import.
            </p>
          </div>
          <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(12rem,18rem)]">
            <FileInput
              id="tax-import-csv-file"
              accept=".csv,text/csv"
              disabled={disabled}
              fileName={fileName}
              onFileChange={onFileChange}
            />
            <div className="space-y-2">
              <FormFieldLabel htmlFor="tax-import-file-name" optional>
                Nom du fichier
              </FormFieldLabel>
              <Input
                id="tax-import-file-name"
                name="fileName"
                value={fileName}
                onChange={(event) => onFileNameChange(event.target.value)}
                placeholder="Ex. export-fiscal.csv"
                disabled={disabled}
              />
            </div>
          </div>
          {fileError ? (
            <p className="text-xs leading-5 text-destructive">{fileError}</p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function TaxImportCsvTextField({
  config,
  csvDataRowCount,
  csvSizeKilobytes,
  csvText,
  disabled,
  onCsvTextChange,
}: {
  config: TaxImportConfig;
  csvDataRowCount: number;
  csvSizeKilobytes: number;
  csvText: string;
  disabled: boolean;
  onCsvTextChange: (value: string) => void;
}) {
  return (
    <div className="space-y-3 lg:col-span-2">
      <details
        className="group rounded-xl border border-border/70 bg-app-surface-raised/35 px-3 py-2"
        open
      >
        <summary className="cursor-pointer text-sm font-medium text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring">
          Coller ou corriger le CSV manuellement
        </summary>
        <div className="mt-3 space-y-2">
          <FormFieldLabel htmlFor="tax-import-csv" required>
            {config.csvLabel}
          </FormFieldLabel>
          <Textarea
            id="tax-import-csv"
            name="csvText"
            value={csvText}
            onChange={(event) => onCsvTextChange(event.target.value)}
            placeholder={config.placeholder}
            disabled={disabled}
            maxLength={PORTFOLIO_TAX_IMPORT_MAX_CSV_BYTES}
            aria-describedby="tax-import-csv-limit"
            className="min-h-36 font-mono text-xs"
          />
          <p
            id="tax-import-csv-limit"
            className="text-xs leading-5 text-muted-foreground"
          >
            {PORTFOLIO_TAX_IMPORT_LIMIT_HELP_TEXT} {csvDataRowCount} ligne
            {csvDataRowCount > 1 ? 's' : ''}, {csvSizeKilobytes} Ko saisi
            {csvSizeKilobytes > 1 ? 's' : ''}.
          </p>
        </div>
      </details>
      <details className="group rounded-lg border border-border/70 bg-app-surface-raised/35 px-3 py-2">
        <summary className="cursor-pointer text-sm font-medium text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring">
          Format attendu et exemple
        </summary>
        <p className="mt-2 text-xs leading-5 text-muted-foreground">
          Séparateur virgule ou point-virgule accepté. Les dates peuvent être au
          format ISO ou français.
        </p>
        <p className="mt-2 text-xs leading-5 text-muted-foreground">
          {config.typeHelp}
        </p>
        <pre className="mt-3 overflow-x-auto rounded-md bg-background/80 p-3 font-mono text-xs leading-5 text-zinc-200">
          {config.exampleCsv}
        </pre>
      </details>
    </div>
  );
}

function TaxImportAlerts({
  csvLimitError,
  state,
}: {
  csvLimitError: string | null;
  state: PortfolioTaxImportFormState;
}) {
  return (
    <>
      {csvLimitError ? (
        <StatusAlert
          variant="error"
          description={csvLimitError}
          className="lg:col-span-2"
        />
      ) : null}
      {state.status === 'error' &&
      state.message &&
      !isBillingQuotaErrorMessage(state.message) ? (
        <StatusAlert
          variant="error"
          description={state.message}
          className="lg:col-span-2"
        />
      ) : null}
    </>
  );
}

function TaxImportSubmitButton({
  csvLimitError,
  fileError,
  pending,
}: {
  csvLimitError: string | null;
  fileError: string | null;
  pending: boolean;
}) {
  return (
    <div className="flex items-end lg:col-span-2">
      <ActionButton
        type="submit"
        variant="primary"
        disabled={pending || Boolean(csvLimitError || fileError)}
        iconStart={
          pending ? (
            <LoadingSpinner />
          ) : (
            <FileUp aria-hidden="true" className="h-4 w-4" />
          )
        }
      >
        Préparer l’import
      </ActionButton>
    </div>
  );
}

export function getTaxImportConfig(
  accountKind: PortfolioAccountSummary['kind'],
): TaxImportConfig | null {
  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.crypto) {
    return {
      action: stageCryptoTaxImportCsvAction,
      csvLabel: 'CSV crypto',
      description:
        'Collez un export CSV crypto pour préparer les lignes avant de les appliquer aux données fiscales utilisées pour l’estimation.',
      exampleCsv:
        'date;type;montant;frais;note\n2026-05-12;achat;1000,00;12,50;Acquisition BTC\n2026-06-18;cession;450,00;3,00;Vente partielle',
      expectedData:
        'prix d’acquisition, cessions, frais et données nécessaires au calcul fiscal crypto',
      placeholder: 'Date;Type;Montant;Frais',
      title: 'Importer un historique fiscal crypto',
      typeHelp:
        'Colonne type : achat (acquisition crypto), cession ou vente (cession imposable), conversion (échange crypto-crypto).',
    };
  }

  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.brokerage) {
    return {
      action: stageBrokerageTaxImportCsvAction,
      csvLabel: 'CSV CTO',
      description:
        'Collez un export CSV CTO pour préparer les acquisitions, transferts entrants et prix de revient avant revue.',
      exampleCsv:
        'date;type;support;montant;quantité;prix unitaire;prix de revient;frais\n2026-01-12;achat;ETF World;1000,00;10;100,00;;2,50\n2026-04-03;cession;ETF World;480,00;;;400,00;1,50',
      expectedData:
        'acquisitions, transferts entrants, cessions, PRU, quantités et frais',
      placeholder: 'Date;Type;Montant;Prix de revient;Frais',
      title: 'Importer un historique fiscal CTO',
      typeHelp:
        'Colonne type : achat (acquisition), cession ou vente (cession de titres), transfert entrant ou apport de titres (titres reçus avec prix de revient).',
    };
  }

  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.lifeInsurance) {
    return {
      action: stageLifeInsuranceTaxImportCsvAction,
      csvLabel: 'CSV assurance-vie',
      description:
        'Collez un export CSV assurance-vie pour préparer les primes, produits taxables et prélèvements sociaux avant revue.',
      exampleCsv:
        'date;type;montant;support;note\n2026-02-01;prime;1200,00;unités de compte;Versement\n2026-05-15;produit taxable;320,00;fonds euro;Rachat partiel',
      expectedData:
        'primes, produits taxables, support concerné et prélèvements sociaux déjà payés si disponibles',
      placeholder: 'Date;Type;Montant;Support;Note',
      title: 'Importer un historique fiscal assurance-vie',
      typeHelp:
        'Colonne type : prime avant 2017, prime depuis 2017, produit taxable ou gain, prélèvement social / CSG.',
    };
  }

  if (
    accountKind === PORTFOLIO_ACCOUNT_KINDS.pee ||
    accountKind === PORTFOLIO_ACCOUNT_KINDS.perco
  ) {
    return {
      action: stageEmployeeSavingsTaxImportCsvAction,
      csvLabel: 'CSV épargne salariale',
      description:
        'Collez un export CSV PEE/PERCO pour préparer les versements, produits et dates de disponibilité avant revue.',
      exampleCsv:
        'date;type;montant;date de disponibilité;support;note\n2026-01-10;versement;1200,00;2031-01-10;PEE World;Participation',
      expectedData:
        'versements, produits, supports et dates de disponibilité des sommes bloquées',
      placeholder: 'Date;Type;Montant;Date de disponibilité;Support;Note',
      title: 'Importer un historique fiscal épargne salariale',
      typeHelp:
        'Colonne type : versement, abondement, participation, intéressement, prime, produit, gain, plus-value, intérêt ou revenu.',
    };
  }

  return null;
}

function TaxImportBatchList({
  accountId,
  currentPlan,
  importBatches,
  onPageChange,
  pagination,
  readOnly,
}: {
  accountId: string;
  currentPlan: BillingPlan;
  importBatches: readonly PortfolioTaxImportBatchWithRows[];
  onPageChange?: ((page: number) => void) | undefined;
  pagination?: AccountTaxImportCardProps['pagination'];
  readOnly: boolean;
}) {
  if (importBatches.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border/80 bg-app-surface-raised/50 px-4 py-3">
        <p className="text-sm font-medium text-zinc-100">
          Aucun fichier importé pour le moment.
        </p>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">
          Les imports préparés apparaîtront ici avant d’être utilisés dans
          l’estimation.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {pagination ? (
        <p className="text-xs text-muted-foreground">
          {pagination.totalCount} import
          {pagination.totalCount > 1 ? 's fiscaux' : ' fiscal'}.
        </p>
      ) : null}
      <ul className="divide-y divide-border/70 rounded-xl border border-border/70">
        {importBatches.map((batch) => (
          <TaxImportBatchListItem
            key={batch.id}
            accountId={accountId}
            batch={batch}
            currentPlan={currentPlan}
            readOnly={readOnly}
          />
        ))}
      </ul>
      {pagination && onPageChange ? (
        <PaginationControl
          currentPage={pagination.currentPage}
          onPageChange={onPageChange}
          pageCount={pagination.pageCount}
        />
      ) : null}
    </div>
  );
}

function TaxImportBatchListItem({
  accountId,
  batch,
  currentPlan,
  readOnly,
}: {
  accountId: string;
  batch: PortfolioTaxImportBatchWithRows;
  currentPlan: BillingPlan;
  readOnly: boolean;
}) {
  const canApply =
    !readOnly &&
    batch.status === 'STAGED' &&
    hasReadyTaxImportRows(batch) &&
    hasOnlyReadyOrIgnoredTaxImportRows(batch);
  const hasBlockedRows =
    batch.status === 'STAGED' && !hasOnlyReadyOrIgnoredTaxImportRows(batch);
  const rowStatusSummary = summarizeTaxImportRowStatuses(batch);

  return (
    <li className="space-y-4 px-4 py-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <p className="text-sm font-medium text-white">
            {formatTaxImportKind(batch.kind)}
          </p>
          <p className="text-xs leading-5 text-muted-foreground">
            {batch.fileName ?? 'CSV sans nom'} · {batch.rowCount} ligne
            {batch.rowCount > 1 ? 's' : ''} ·{' '}
            {formatTaxImportStatus(batch.status)}
          </p>
          <TaxImportRowStatusSummary summary={rowStatusSummary} />
        </div>
        {canApply ? (
          <div className="flex flex-wrap gap-2">
            <ApplyTaxImportBatchForm
              accountId={accountId}
              batchId={batch.id}
              currentPlan={currentPlan}
            />
            <RejectTaxImportBatchForm
              accountId={accountId}
              batchId={batch.id}
            />
          </div>
        ) : !readOnly && batch.status === 'STAGED' ? (
          <RejectTaxImportBatchForm accountId={accountId} batchId={batch.id} />
        ) : null}
      </div>
      {hasBlockedRows ? (
        <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          Corrigez ou retirez les lignes en erreur avant d’appliquer cet import.
        </p>
      ) : null}
      <TaxImportRowPreview
        accountId={accountId}
        batchId={batch.id}
        batchStatus={batch.status}
        readOnly={readOnly}
        rows={batch.rows}
        totalRowCount={batch.rowCount}
        visibleRowCount={batch.visibleRowCount ?? batch.rows.length}
      />
    </li>
  );
}

function TaxImportRowStatusSummary({
  summary,
}: {
  summary: TaxImportRowStatusCounts;
}) {
  const visibleItems = TAX_IMPORT_ROW_STATUS_SUMMARY_ITEMS.filter(
    (item) => summary[item.status] > 0,
  );

  if (visibleItems.length === 0) {
    return null;
  }

  return (
    <dl className="flex flex-wrap gap-2 text-xs">
      {visibleItems.map((item) => (
        <div
          key={item.status}
          className="rounded-full border border-border/70 bg-muted/30 px-2.5 py-1 text-muted-foreground"
        >
          <dt className="sr-only">{item.label}</dt>
          <dd>
            <span className="font-medium text-white">
              {summary[item.status]}
            </span>{' '}
            {item.label}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function ApplyTaxImportBatchForm({
  accountId,
  batchId,
  currentPlan,
}: {
  accountId: string;
  batchId: string;
  currentPlan: BillingPlan;
}) {
  const [state, formAction, pending] = useActionState(
    async (
      previousState: PortfolioTaxImportFormState,
      formData: FormData,
    ): Promise<PortfolioTaxImportFormState> => {
      return applyPortfolioTaxImportBatchAction(previousState, formData);
    },
    INITIAL_TAX_IMPORT_FORM_STATE,
  );
  const quotaDialog = useBillingQuotaDialogState(state);

  useActionStateFeedback(state);

  return (
    <>
      <form
        action={formAction}
        className="space-y-2"
        onSubmit={quotaDialog.resetDismissal}
      >
        <input type="hidden" name="accountId" value={accountId} />
        <input type="hidden" name="batchId" value={batchId} />
        <ActionButton
          type="submit"
          variant="surface"
          size="compact"
          disabled={pending}
          iconStart={
            pending ? (
              <LoadingSpinner />
            ) : (
              <Play aria-hidden="true" className="h-4 w-4" />
            )
          }
        >
          Appliquer
        </ActionButton>
        {state.status === 'error' &&
        state.message &&
        !isBillingQuotaErrorMessage(state.message) ? (
          <p className="text-xs text-destructive">{state.message}</p>
        ) : null}
      </form>

      <Dialog open={quotaDialog.open} onOpenChange={quotaDialog.onOpenChange}>
        <DialogContent>
          <BillingQuotaUpgradeDialogContent
            currentPlan={currentPlan}
            reason="taxImports"
          />
        </DialogContent>
      </Dialog>
    </>
  );
}

function RejectTaxImportBatchForm({
  accountId,
  batchId,
}: {
  accountId: string;
  batchId: string;
}) {
  const [state, formAction, pending] = useActionState(
    rejectPortfolioTaxImportBatchAction,
    INITIAL_TAX_IMPORT_FORM_STATE,
  );

  useActionStateFeedback(state);

  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="accountId" value={accountId} />
      <input type="hidden" name="batchId" value={batchId} />
      <ActionButton
        type="submit"
        variant="surface"
        size="compact"
        disabled={pending}
        iconStart={
          pending ? (
            <LoadingSpinner />
          ) : (
            <XCircle aria-hidden="true" className="h-4 w-4" />
          )
        }
      >
        Ignorer
      </ActionButton>
      {state.status === 'error' && state.message ? (
        <p className="text-xs text-destructive">{state.message}</p>
      ) : null}
    </form>
  );
}

function TaxImportRowPreview({
  accountId,
  batchId,
  batchStatus,
  readOnly,
  rows,
  totalRowCount,
  visibleRowCount,
}: {
  accountId: string;
  batchId: string;
  batchStatus: PortfolioTaxImportStatus;
  readOnly: boolean;
  rows: readonly PortfolioTaxImportRowSummary[];
  totalRowCount: number;
  visibleRowCount: number;
}) {
  if (rows.length === 0) {
    return (
      <p className="rounded-lg border border-border/70 bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
        Aucune ligne détectée dans cet import.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      <div className="overflow-x-auto rounded-lg border border-border/70">
        <table className="w-full min-w-[56rem] text-left text-xs">
          <thead className="bg-muted/40 text-muted-foreground">
            <tr>
              <th scope="col" className="px-3 py-2 font-medium">
                Ligne
              </th>
              <th scope="col" className="px-3 py-2 font-medium">
                Date (date)
              </th>
              <th scope="col" className="px-3 py-2 font-medium">
                Opération (type)
              </th>
              <th scope="col" className="px-3 py-2 font-medium">
                Support (support)
              </th>
              <th scope="col" className="px-3 py-2 font-medium">
                Montant (montant/amount)
              </th>
              <th scope="col" className="px-3 py-2 font-medium">
                PRU (prix de revient/cost basis)
              </th>
              <th scope="col" className="px-3 py-2 font-medium">
                Frais (frais/fees)
              </th>
              <th scope="col" className="px-3 py-2 font-medium">
                Données fiscales
              </th>
              <th scope="col" className="px-3 py-2 font-medium">
                Statut
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70">
            {rows.map((row) => {
              const normalizedData = readNormalizedImportData(
                row.normalizedData,
              );

              return (
                <tr key={row.id}>
                  <td className="px-3 py-2 text-muted-foreground">
                    {row.rowIndex}
                  </td>
                  <td className="px-3 py-2 text-white">
                    {normalizedData.acquiredAt ?? '—'}
                  </td>
                  <td className="px-3 py-2 text-white">
                    {formatTaxImportOperation(normalizedData.kind)}
                  </td>
                  <td className="px-3 py-2 text-white">
                    {normalizedData.positionLabel ?? '—'}
                  </td>
                  <td className="px-3 py-2 text-white">
                    {normalizedData.amount ?? '—'}
                  </td>
                  <td className="px-3 py-2 text-white">
                    {normalizedData.costBasisAmount ?? '—'}
                  </td>
                  <td className="px-3 py-2 text-white">
                    {normalizedData.feeAmount ?? '—'}
                  </td>
                  <td className="px-3 py-2 text-muted-foreground">
                    {formatTaxImportFiscalDetails(normalizedData)}
                  </td>
                  <td className="px-3 py-2">
                    <div className="space-y-2">
                      <span className="text-muted-foreground">
                        {formatTaxImportRowStatus(row.status)}
                      </span>
                      {!readOnly &&
                      batchStatus === 'STAGED' &&
                      row.status !== 'APPLIED' &&
                      row.status !== 'IGNORED' ? (
                        <RejectTaxImportRowForm
                          accountId={accountId}
                          batchId={batchId}
                          rowId={row.id}
                        />
                      ) : null}
                    </div>
                    {row.errorMessage ? (
                      <span className="block text-destructive">
                        {row.errorMessage}
                      </span>
                    ) : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {visibleRowCount < totalRowCount ? (
        <p className="text-xs text-muted-foreground">
          Aperçu limité aux {visibleRowCount} premières lignes sur{' '}
          {totalRowCount}. Appliquer ou ignorer l&apos;import traite bien toutes
          les lignes.
        </p>
      ) : null}
    </div>
  );
}

function RejectTaxImportRowForm({
  accountId,
  batchId,
  rowId,
}: {
  accountId: string;
  batchId: string;
  rowId: string;
}) {
  const [state, formAction, pending] = useActionState(
    rejectPortfolioTaxImportRowAction,
    INITIAL_TAX_IMPORT_FORM_STATE,
  );

  useActionStateFeedback(state);

  return (
    <form action={formAction} className="space-y-1">
      <input type="hidden" name="accountId" value={accountId} />
      <input type="hidden" name="batchId" value={batchId} />
      <input type="hidden" name="rowId" value={rowId} />
      <ActionButton
        type="submit"
        variant="subtle"
        size="compact"
        disabled={pending}
        iconStart={
          pending ? (
            <LoadingSpinner />
          ) : (
            <XCircle aria-hidden="true" className="h-4 w-4" />
          )
        }
      >
        Ignorer la ligne
      </ActionButton>
      {state.status === 'error' && state.message ? (
        <p className="text-xs text-destructive">{state.message}</p>
      ) : null}
    </form>
  );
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
