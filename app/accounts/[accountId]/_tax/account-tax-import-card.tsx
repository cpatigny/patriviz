'use client';

/**
 * @fileoverview Account-level fiscal import staging and apply controls.
 */

import { useActionState, useState } from 'react';
import { FileUp, Play, XCircle } from 'lucide-react';

import { ActionButton } from '@/components/ui/action';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { FileInput } from '@/components/ui/file-input';
import { FormFieldLabel } from '@/components/ui/form-field-label';
import { Input } from '@/components/ui/input';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { PaginationControl } from '@/components/ui/pagination';
import { StatusAlert } from '@/components/ui/status-alert';
import { Textarea } from '@/components/ui/textarea';
import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
import { useActionStateFeedback } from '@/lib/hooks/use-action-state-feedback';
import {
  countPortfolioTaxImportCsvDataRows,
  getPortfolioTaxImportCsvLimitError,
  getPortfolioTaxImportCsvSizeBytes,
  PORTFOLIO_TAX_IMPORT_LIMIT_HELP_TEXT,
  PORTFOLIO_TAX_IMPORT_MAX_CSV_BYTES,
} from '@/lib/portfolio/tax/imports/portfolio-tax-import-limits';
import { LIFE_INSURANCE_PREMIUM_REGIME_CUTOFF_DISPLAY } from '@/lib/portfolio/tax/rules/portfolio-tax-rules';
import type {
  PortfolioAccountSummary,
  PortfolioTaxImportKind,
  PortfolioTaxImportRowStatus,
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

const INITIAL_TAX_IMPORT_FORM_STATE: PortfolioTaxImportFormState = {
  message: null,
  status: 'idle',
};

type AccountTaxImportCardProps = {
  account: Pick<PortfolioAccountSummary, 'id' | 'kind'>;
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
};

/**
 * Renders fiscal import staging controls for account types that support it.
 *
 * @param props Account, read-only flag, and recent import batches.
 * @returns Import card for supported account types, otherwise null.
 */
export function AccountTaxImportCard({
  account,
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
          onImportStaged={onImportStaged}
        />
      )}

      <TaxImportBatchList
        accountId={account.id}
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
  onImportStaged,
}: {
  accountId: string;
  config: TaxImportConfig;
  onImportStaged?: (() => void) | undefined;
}) {
  const [fileError, setFileError] = useState<string | null>(null);
  const [fileName, setFileName] = useState('');
  const [csvText, setCsvText] = useState('');
  const [state, formAction, pending] = useActionState(
    config.action,
    INITIAL_TAX_IMPORT_FORM_STATE,
  );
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
    <form action={formAction} className="grid gap-4 lg:grid-cols-2">
      <div className="rounded-lg border border-border/70 bg-app-surface-raised/45 px-4 py-3 lg:col-span-2">
        <p className="text-sm font-medium text-zinc-100">
          À quoi sert cet import ?
        </p>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">
          Il complète l’historique fiscal utilisé pour les estimations :{' '}
          {config.expectedData}. Ce n’est pas un import de valorisations ou
          d’opérations de portefeuille. Les lignes sont d’abord préparées pour
          revue : aucune donnée fiscale n’est appliquée tant que vous ne cliquez
          pas sur Appliquer.
        </p>
      </div>
      <input type="hidden" name="accountId" value={accountId} />
      <div className="space-y-2">
        <FormFieldLabel htmlFor="tax-import-csv-file" optional>
          Fichier CSV
        </FormFieldLabel>
        <FileInput
          id="tax-import-csv-file"
          accept=".csv,text/csv"
          disabled={pending}
          fileName={fileName}
          onFileChange={loadTaxCsvFile}
        />
        <p className="text-xs leading-5 text-muted-foreground">
          Le fichier remplit automatiquement le contenu CSV. Vous pouvez le
          relire ou le corriger avant de préparer l’import.
        </p>
        {fileError ? (
          <p className="text-xs leading-5 text-destructive">{fileError}</p>
        ) : null}
      </div>
      <div className="space-y-2">
        <FormFieldLabel htmlFor="tax-import-file-name" optional>
          Nom du fichier
        </FormFieldLabel>
        <Input
          id="tax-import-file-name"
          name="fileName"
          value={fileName}
          onChange={(event) => setFileName(event.target.value)}
          placeholder="Ex. export-fiscal.csv"
          disabled={pending}
        />
      </div>
      <div className="space-y-2 lg:col-span-2">
        <FormFieldLabel htmlFor="tax-import-csv" required>
          {config.csvLabel}
        </FormFieldLabel>
        <Textarea
          id="tax-import-csv"
          name="csvText"
          value={csvText}
          onChange={(event) => {
            setFileError(null);
            setCsvText(event.target.value);
          }}
          placeholder={config.placeholder}
          disabled={pending}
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
        <details className="group rounded-lg border border-border/70 bg-app-surface-raised/35 px-3 py-2">
          <summary className="cursor-pointer text-sm font-medium text-zinc-100 outline-none focus-visible:ring-2 focus-visible:ring-ring">
            Format attendu et exemple
          </summary>
          <p className="mt-2 text-xs leading-5 text-muted-foreground">
            Séparateur virgule ou point-virgule accepté. Les dates peuvent être
            au format ISO ou français.
          </p>
          <pre className="mt-3 overflow-x-auto rounded-md bg-background/80 p-3 font-mono text-xs leading-5 text-zinc-200">
            {config.exampleCsv}
          </pre>
        </details>
      </div>
      {csvLimitError ? (
        <StatusAlert
          variant="error"
          description={csvLimitError}
          className="lg:col-span-2"
        />
      ) : null}
      {state.status === 'error' && state.message ? (
        <StatusAlert
          variant="error"
          description={state.message}
          className="lg:col-span-2"
        />
      ) : null}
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
    </form>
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
    };
  }

  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.brokerage) {
    return {
      action: stageBrokerageTaxImportCsvAction,
      csvLabel: 'CSV CTO',
      description:
        'Collez un export CSV CTO pour préparer les acquisitions, transferts entrants et prix de revient avant revue.',
      exampleCsv:
        'date;type;position;montant;quantité;prix unitaire;prix de revient;frais\n2026-01-12;achat;ETF World;1000,00;10;100,00;;2,50\n2026-04-03;cession;ETF World;480,00;;;400,00;1,50',
      expectedData:
        'acquisitions, transferts entrants, cessions, PRU, quantités et frais',
      placeholder: 'Date;Type;Montant;Prix de revient;Frais',
      title: 'Importer un historique fiscal CTO',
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
        'date;type;montant;date de disponibilité;position;note\n2026-01-10;versement;1200,00;2031-01-10;PEE World;Participation',
      expectedData:
        'versements, produits, supports et dates de disponibilité des sommes bloquées',
      placeholder: 'Date;Type;Montant;Date de disponibilité;Position;Note',
      title: 'Importer un historique fiscal épargne salariale',
    };
  }

  return null;
}

function TaxImportBatchList({
  accountId,
  importBatches,
  onPageChange,
  pagination,
  readOnly,
}: {
  accountId: string;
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
  readOnly,
}: {
  accountId: string;
  batch: PortfolioTaxImportBatchWithRows;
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
            <ApplyTaxImportBatchForm accountId={accountId} batchId={batch.id} />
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
}: {
  accountId: string;
  batchId: string;
}) {
  const [state, formAction, pending] = useActionState(
    applyPortfolioTaxImportBatchAction,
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
            <Play aria-hidden="true" className="h-4 w-4" />
          )
        }
      >
        Appliquer
      </ActionButton>
      {state.status === 'error' && state.message ? (
        <p className="text-xs text-destructive">{state.message}</p>
      ) : null}
    </form>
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
                Date
              </th>
              <th scope="col" className="px-3 py-2 font-medium">
                Opération
              </th>
              <th scope="col" className="px-3 py-2 font-medium">
                Position
              </th>
              <th scope="col" className="px-3 py-2 font-medium">
                Montant
              </th>
              <th scope="col" className="px-3 py-2 font-medium">
                PRU
              </th>
              <th scope="col" className="px-3 py-2 font-medium">
                Frais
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

function formatTaxImportKind(kind: PortfolioTaxImportKind) {
  if (kind === 'CRYPTO_CSV') {
    return 'Import CSV crypto';
  }

  if (kind === 'BROKERAGE_CSV') {
    return 'Import CSV CTO';
  }

  if (kind === 'EMPLOYEE_SAVINGS_CSV') {
    return 'Import CSV épargne salariale';
  }

  return 'Import CSV assurance-vie';
}

function formatTaxImportStatus(status: PortfolioTaxImportStatus) {
  switch (status) {
    case 'APPLIED':
      return 'appliqué';
    case 'FAILED':
      return 'en erreur';
    case 'REJECTED':
      return 'ignoré';
    case 'STAGED':
      return 'à appliquer';
  }
}

function formatTaxImportRowStatus(status: PortfolioTaxImportRowStatus) {
  switch (status) {
    case 'APPLIED':
      return 'appliquée';
    case 'ERROR':
      return 'en erreur';
    case 'IGNORED':
      return 'ignorée';
    case 'PENDING':
      return 'en attente';
    case 'READY':
      return 'prête';
  }
}

type TaxImportRowStatusCounts = Record<PortfolioTaxImportRowStatus, number>;

const TAX_IMPORT_ROW_STATUS_SUMMARY_ITEMS: Array<{
  label: string;
  status: PortfolioTaxImportRowStatus;
}> = [
  { label: 'prêtes', status: 'READY' },
  { label: 'en erreur', status: 'ERROR' },
  { label: 'appliquées', status: 'APPLIED' },
  { label: 'ignorées', status: 'IGNORED' },
  { label: 'en attente', status: 'PENDING' },
];

function summarizeTaxImportRowStatuses(
  batch: PortfolioTaxImportBatchWithRows,
): TaxImportRowStatusCounts {
  return (
    batch.rowStatusCounts ?? summarizePreviewTaxImportRowStatuses(batch.rows)
  );
}

function summarizePreviewTaxImportRowStatuses(
  rows: readonly PortfolioTaxImportRowSummary[],
) {
  return rows.reduce<TaxImportRowStatusCounts>(
    (summary, row) => {
      summary[row.status] += 1;
      return summary;
    },
    {
      APPLIED: 0,
      ERROR: 0,
      IGNORED: 0,
      PENDING: 0,
      READY: 0,
    },
  );
}

function hasReadyTaxImportRows(batch: PortfolioTaxImportBatchWithRows) {
  const summary = summarizeTaxImportRowStatuses(batch);

  return summary.READY > 0;
}

function hasOnlyReadyOrIgnoredTaxImportRows(
  batch: PortfolioTaxImportBatchWithRows,
) {
  const summary = summarizeTaxImportRowStatuses(batch);

  return summary.ERROR === 0 && summary.PENDING === 0;
}

function formatTaxImportOperation(kind: string | null) {
  if (!kind) {
    return '—';
  }

  return TAX_IMPORT_OPERATION_LABELS[kind] ?? '—';
}

const TAX_IMPORT_OPERATION_LABELS: Record<string, string> = {
  CRYPTO_ACQUISITION: 'Acquisition',
  CRYPTO_CONVERSION: 'Conversion',
  CRYPTO_DISPOSAL: 'Cession',
  EMPLOYEE_SAVINGS_PAYMENT: 'Versement',
  EMPLOYEE_SAVINGS_PRODUCT: 'Produit',
  LIFE_INSURANCE_POST_2017_PREMIUM: 'Prime',
  LIFE_INSURANCE_PRE_2017_PREMIUM: 'Prime',
  LIFE_INSURANCE_PRODUCT: 'Produit taxable',
  LIFE_INSURANCE_SOCIAL_CONTRIBUTIONS_PAID: 'Prélèvements sociaux',
  SECURITY_ACQUISITION: 'Acquisition',
  SECURITY_DISPOSAL: 'Cession',
  TRANSFER_IN: 'Transfert entrant',
};

function readNormalizedImportData(value: unknown) {
  if (!isRecord(value)) {
    return {
      acquiredAt: null,
      amount: null,
      costBasisAmount: null,
      feeAmount: null,
      globalAcquisitionCostAmount: null,
      globalPortfolioValueBeforeDisposalAmount: null,
      kind: null,
      positionLabel: null,
      productType: null,
      quantity: null,
      taxRegime: null,
      unitPrice: null,
      availableAt: null,
    };
  }
  const cryptoDisposalMetadata = readCryptoDisposalMetadata(value.metadata);

  return {
    acquiredAt: readStringValue(value.acquiredAt),
    amount: readStringValue(value.amount),
    costBasisAmount: readStringValue(value.costBasisAmount),
    feeAmount: readStringValue(value.feeAmount),
    globalAcquisitionCostAmount: readStringValue(
      cryptoDisposalMetadata?.globalAcquisitionCostAmount,
    ),
    globalPortfolioValueBeforeDisposalAmount: readStringValue(
      cryptoDisposalMetadata?.globalPortfolioValueBeforeDisposalAmount,
    ),
    kind: readStringValue(value.kind),
    positionLabel: readStringValue(value.positionLabel),
    productType: readStringValue(value.productType),
    quantity: readStringValue(value.quantity),
    taxRegime: readStringValue(value.taxRegime),
    unitPrice: readStringValue(value.unitPrice),
    availableAt: readStringValue(value.availableAt),
  };
}

function formatTaxImportFiscalDetails(
  normalizedData: ReturnType<typeof readNormalizedImportData>,
) {
  if (normalizedData.kind === 'CRYPTO_DISPOSAL') {
    return formatCryptoDisposalTaxImportFiscalDetails(normalizedData);
  }

  return formatGenericTaxImportFiscalDetails(normalizedData);
}

function formatCryptoDisposalTaxImportFiscalDetails(
  normalizedData: ReturnType<typeof readNormalizedImportData>,
) {
  return [
    formatMissingCryptoDisposalPortfolioDetail(normalizedData),
    normalizedData.quantity ? `Quantité : ${normalizedData.quantity}` : null,
    normalizedData.unitPrice
      ? `Prix unitaire : ${normalizedData.unitPrice}`
      : null,
    normalizedData.globalAcquisitionCostAmount
      ? `Prix total d'acquisition : ${normalizedData.globalAcquisitionCostAmount}`
      : null,
    normalizedData.globalPortfolioValueBeforeDisposalAmount
      ? `Valeur avant cession : ${normalizedData.globalPortfolioValueBeforeDisposalAmount}`
      : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

function formatMissingCryptoDisposalPortfolioDetail(
  normalizedData: ReturnType<typeof readNormalizedImportData>,
) {
  if (
    normalizedData.kind !== 'CRYPTO_DISPOSAL' ||
    (normalizedData.globalAcquisitionCostAmount &&
      normalizedData.globalPortfolioValueBeforeDisposalAmount)
  ) {
    return null;
  }

  return 'Données crypto incomplètes : indiquez le prix total d’acquisition et la valeur du portefeuille avant cession pour éviter une estimation partielle';
}

function formatGenericTaxImportFiscalDetails(
  normalizedData: ReturnType<typeof readNormalizedImportData>,
) {
  const details = [
    formatMissingTransferInCostBasisDetail(normalizedData),
    normalizedData.quantity ? `Quantité : ${normalizedData.quantity}` : null,
    normalizedData.unitPrice
      ? `Prix unitaire : ${normalizedData.unitPrice}`
      : null,
    normalizedData.availableAt
      ? `Disponible le : ${normalizedData.availableAt}`
      : null,
    normalizedData.taxRegime
      ? `Régime : ${formatTaxImportRegime(normalizedData.taxRegime)}`
      : null,
    normalizedData.productType
      ? `Support : ${formatTaxImportProductType(normalizedData.productType)}`
      : null,
  ].filter(Boolean);

  return details.length > 0 ? details.join(' · ') : '—';
}

function formatMissingTransferInCostBasisDetail(
  normalizedData: ReturnType<typeof readNormalizedImportData>,
) {
  if (normalizedData.kind !== 'TRANSFER_IN' || normalizedData.costBasisAmount) {
    return null;
  }

  return 'PRU manquant : ce transfert entrant rendra l’estimation fiscale partielle';
}

function formatTaxImportRegime(taxRegime: string) {
  switch (taxRegime) {
    case 'CAPITAL_GAINS':
      return 'plus-values';
    case 'DEDUCTED_CONTRIBUTION':
      return 'versements déduits';
    case 'EMPLOYEE_SAVINGS_LOCKED':
      return 'épargne salariale bloquée';
    case 'EXEMPT':
      return 'exonéré';
    case 'LIFE_INSURANCE_POST_2017':
      return `assurance-vie depuis ${LIFE_INSURANCE_PREMIUM_REGIME_CUTOFF_DISPLAY}`;
    case 'LIFE_INSURANCE_PRE_2017':
      return `assurance-vie avant ${LIFE_INSURANCE_PREMIUM_REGIME_CUTOFF_DISPLAY}`;
    case 'NON_DEDUCTED_CONTRIBUTION':
      return 'versements non déduits';
    case 'PFU':
      return 'PFU';
    case 'SOCIAL_CONTRIBUTIONS_ONLY':
      return 'prélèvements sociaux seuls';
    case 'UNKNOWN':
      return 'inconnu';
    default:
      return taxRegime;
  }
}

function formatTaxImportProductType(productType: string) {
  switch (productType) {
    case 'CRYPTO_ASSET':
      return 'crypto';
    case 'EMPLOYEE_SAVINGS_UNIT':
      return 'épargne salariale';
    case 'EURO_FUND':
      return 'fonds euros';
    case 'FUND':
      return 'fonds';
    case 'RETIREMENT_COMPARTMENT':
      return 'compartiment retraite';
    case 'SECURITY':
      return 'titres';
    case 'UNIT_LINKED':
      return 'unités de compte';
    case 'CASH':
      return 'espèces';
    case 'OTHER':
      return 'autre';
    default:
      return productType;
  }
}

function readCryptoDisposalMetadata(value: unknown) {
  if (!isRecord(value) || !isRecord(value.cryptoDisposal)) {
    return null;
  }

  return value.cryptoDisposal;
}

function readStringValue(value: unknown) {
  return typeof value === 'string' && value.length > 0 ? value : null;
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}
