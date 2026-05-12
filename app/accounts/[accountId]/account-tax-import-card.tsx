'use client';

/**
 * @fileoverview Account-level fiscal import staging and apply controls.
 */

import { useActionState, useState } from 'react';
import { FileUp, Play } from 'lucide-react';

import { ActionButton } from '@/components/ui/action';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { FormFieldLabel } from '@/components/ui/form-field-label';
import { Input } from '@/components/ui/input';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { StatusAlert } from '@/components/ui/status-alert';
import { Textarea } from '@/components/ui/textarea';
import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
import { useActionStateFeedback } from '@/lib/hooks/use-action-state-feedback';
import type {
  PortfolioAccountSummary,
  PortfolioTaxImportKind,
  PortfolioTaxImportStatus,
} from '@/lib/types/portfolio';
import type { PortfolioTaxImportBatchSummary } from '@/lib/portfolio/portfolio-tax-import-repository';

import {
  applyPortfolioTaxImportBatchAction,
  type PortfolioTaxImportFormState,
  stageCryptoTaxImportCsvAction,
} from './tax-import-actions';

const INITIAL_TAX_IMPORT_FORM_STATE: PortfolioTaxImportFormState = {
  message: null,
  status: 'idle',
};

type AccountTaxImportCardProps = {
  account: Pick<PortfolioAccountSummary, 'id' | 'kind'>;
  importBatches: readonly PortfolioTaxImportBatchSummary[];
  readOnly: boolean;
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
  readOnly,
}: AccountTaxImportCardProps) {
  if (account.kind !== PORTFOLIO_ACCOUNT_KINDS.crypto) {
    return null;
  }

  return (
    <Card id="tax-imports" className="scroll-mt-24 px-6 py-6">
      <div className="space-y-5">
        <div className="space-y-2">
          <CardLabel>Import fiscal</CardLabel>
          <CardTitle size="lg">Importer un historique fiscal crypto</CardTitle>
          <CardDescription>
            Collez un export CSV crypto pour préparer les lignes avant de les
            appliquer aux données fiscales utilisées pour l’estimation.
          </CardDescription>
        </div>

        {readOnly ? null : <CryptoTaxImportForm accountId={account.id} />}

        <TaxImportBatchList
          accountId={account.id}
          importBatches={importBatches}
          readOnly={readOnly}
        />
      </div>
    </Card>
  );
}

function CryptoTaxImportForm({ accountId }: { accountId: string }) {
  const [fileName, setFileName] = useState('');
  const [csvText, setCsvText] = useState('');
  const [state, formAction, pending] = useActionState(
    stageCryptoTaxImportCsvAction,
    INITIAL_TAX_IMPORT_FORM_STATE,
  );

  useActionStateFeedback(state, {
    onSuccess: () => {
      queueMicrotask(() => {
        setCsvText('');
        setFileName('');
      });
    },
  });

  return (
    <form action={formAction} className="grid gap-4 lg:grid-cols-2">
      <input type="hidden" name="accountId" value={accountId} />
      <div className="space-y-2">
        <FormFieldLabel htmlFor="tax-import-file-name" optional>
          Nom du fichier
        </FormFieldLabel>
        <Input
          id="tax-import-file-name"
          name="fileName"
          value={fileName}
          onChange={(event) => setFileName(event.target.value)}
          placeholder="Ex. export-crypto.csv"
          disabled={pending}
        />
      </div>
      <div className="space-y-2 lg:col-span-2">
        <FormFieldLabel htmlFor="tax-import-csv" required>
          CSV crypto
        </FormFieldLabel>
        <Textarea
          id="tax-import-csv"
          name="csvText"
          value={csvText}
          onChange={(event) => setCsvText(event.target.value)}
          placeholder="Date;Type;Montant;Frais"
          disabled={pending}
          className="min-h-36 font-mono text-xs"
        />
      </div>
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
          disabled={pending}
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

function TaxImportBatchList({
  accountId,
  importBatches,
  readOnly,
}: {
  accountId: string;
  importBatches: readonly PortfolioTaxImportBatchSummary[];
  readOnly: boolean;
}) {
  if (importBatches.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Aucun import fiscal n’est encore préparé pour ce compte.
      </p>
    );
  }

  return (
    <ul className="divide-y divide-border/70 rounded-xl border border-border/70">
      {importBatches.map((batch) => (
        <li
          key={batch.id}
          className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="space-y-1">
            <p className="text-sm font-medium text-white">
              {formatTaxImportKind(batch.kind)}
            </p>
            <p className="text-xs leading-5 text-muted-foreground">
              {batch.fileName ?? 'CSV sans nom'} · {batch.rowCount} ligne
              {batch.rowCount > 1 ? 's' : ''} ·{' '}
              {formatTaxImportStatus(batch.status)}
            </p>
          </div>
          {readOnly || batch.status !== 'STAGED' ? null : (
            <ApplyTaxImportBatchForm accountId={accountId} batchId={batch.id} />
          )}
        </li>
      ))}
    </ul>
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

function formatTaxImportKind(kind: PortfolioTaxImportKind) {
  if (kind === 'CRYPTO_CSV') {
    return 'Import CSV crypto';
  }

  if (kind === 'BROKERAGE_CSV') {
    return 'Import CSV CTO';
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
