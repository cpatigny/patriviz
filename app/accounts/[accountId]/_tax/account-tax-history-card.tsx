'use client';

/**
 * @fileoverview Manual fiscal-history corrections for account tax estimates.
 */

import { useActionState, useId, useState, useTransition } from 'react';
import { Pencil, Plus, Save, Trash2 } from 'lucide-react';

import { ActionButton } from '@/components/ui/action';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import {
  AlertDialog,
  AlertDialogCancelButton,
  AlertDialogContent,
  AlertDialogDangerHeader,
  AlertDialogFooter,
} from '@/components/ui/alert-dialog';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { DialogFormHeader } from '@/components/ui/dialog-form';
import { FormFieldLabel } from '@/components/ui/form-field-label';
import { Input } from '@/components/ui/input';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_TAX_LOT_KINDS,
  PORTFOLIO_TAX_LOT_PRODUCT_TYPES,
  PORTFOLIO_TAX_LOT_REGIMES,
} from '@/lib/constants/portfolio';
import type {
  PortfolioAccountSummary,
  PortfolioPositionSummary,
  PortfolioTaxLotKind,
  PortfolioTaxLotSummary,
} from '@/lib/types/portfolio';
import type { PortfolioTaxImportBatchWithRows } from '@/lib/portfolio/tax/imports/portfolio-tax-import-repository';
import { LIFE_INSURANCE_PREMIUM_REGIME_CUTOFF_DISPLAY } from '@/lib/portfolio/tax/rules/portfolio-tax-rules';
import { useActionStateFeedback } from '@/lib/hooks/use-action-state-feedback';

import { formatDate } from '../_components/account-detail-formatters';
import {
  AccountTaxImportContent,
  getTaxImportConfig,
} from './account-tax-import-card';
import {
  PortfolioDateField,
  getTodayDateInputValue,
} from '../_components/portfolio-date-field';
import {
  createPortfolioTaxHistoryAction,
  deletePortfolioTaxHistoryAction,
  type DeletePortfolioTaxHistoryState,
  type PortfolioTaxHistoryFormState,
  updatePortfolioTaxHistoryAction,
} from '../_actions/tax-history-actions';
import { loadPortfolioTaxImportBatchesAction } from '../_actions/tax-import-history-actions';
import type { LoadPortfolioTaxImportBatchesActionResult } from '../_actions/tax-import-history-action-model';

const INITIAL_TAX_HISTORY_FORM_STATE: PortfolioTaxHistoryFormState = {
  amountError: null,
  dateError: null,
  message: null,
  quantityError: null,
  status: 'idle',
};

const INITIAL_DELETE_TAX_HISTORY_STATE: DeletePortfolioTaxHistoryState = {
  message: null,
  status: 'idle',
};

type TaxHistoryFormFieldValues = {
  acquiredAt: string;
  amount: string;
  availableAt: string;
  feeAmount: string;
  globalAcquisitionCostAmount: string;
  globalPortfolioValueBeforeDisposalAmount: string;
  kind: string;
  notes: string;
  portfolioPositionId: string;
  productType: string;
  quantity: string;
};

/**
 * Keeps the repeated create/edit tax-history form fields in one state model.
 *
 * @param initialValues Initial values for the form mode.
 * @returns Current field values, setters, and shared reset helpers.
 */
function useTaxHistoryFormFields(initialValues: TaxHistoryFormFieldValues) {
  const [kind, setKind] = useState(initialValues.kind);
  const [portfolioPositionId, setPortfolioPositionId] = useState(
    initialValues.portfolioPositionId,
  );
  const [productType, setProductType] = useState(initialValues.productType);
  const [acquiredAt, setAcquiredAt] = useState(initialValues.acquiredAt);
  const [availableAt, setAvailableAt] = useState(initialValues.availableAt);
  const [amount, setAmount] = useState(initialValues.amount);
  const [feeAmount, setFeeAmount] = useState(initialValues.feeAmount);
  const [globalAcquisitionCostAmount, setGlobalAcquisitionCostAmount] =
    useState(initialValues.globalAcquisitionCostAmount);
  const [
    globalPortfolioValueBeforeDisposalAmount,
    setGlobalPortfolioValueBeforeDisposalAmount,
  ] = useState(initialValues.globalPortfolioValueBeforeDisposalAmount);
  const [quantity, setQuantity] = useState(initialValues.quantity);
  const [notes, setNotes] = useState(initialValues.notes);

  const resetVariableFields = () => {
    setAmount('');
    setAvailableAt('');
    setFeeAmount('');
    setGlobalAcquisitionCostAmount('');
    setGlobalPortfolioValueBeforeDisposalAmount('');
    setQuantity('');
  };

  return {
    changeKind: (nextKind: PortfolioTaxLotKind) => {
      setKind(nextKind);
      setProductType(getDefaultProductType(nextKind));
      resetVariableFields();
    },
    resetAfterCreateSuccess: () => {
      resetVariableFields();
      setNotes('');
    },
    setters: {
      setAcquiredAt,
      setAmount,
      setAvailableAt,
      setFeeAmount,
      setGlobalAcquisitionCostAmount,
      setGlobalPortfolioValueBeforeDisposalAmount,
      setNotes,
      setPortfolioPositionId,
      setProductType,
      setQuantity,
    },
    values: {
      acquiredAt,
      amount,
      availableAt,
      feeAmount,
      globalAcquisitionCostAmount,
      globalPortfolioValueBeforeDisposalAmount,
      kind,
      notes,
      portfolioPositionId,
      productType,
      quantity,
    },
  };
}

type TaxHistoryKindOption = {
  help: string;
  kind: PortfolioTaxLotKind;
  label: string;
};

type AccountTaxHistoryCardProps = {
  account: Pick<PortfolioAccountSummary, 'id' | 'kind'>;
  embedded?: boolean;
  importBatches?: readonly PortfolioTaxImportBatchWithRows[] | undefined;
  positions: readonly PortfolioPositionSummary[];
  readOnly: boolean;
  taxLots: readonly PortfolioTaxLotSummary[];
};

const EMPTY_IMPORT_BATCHES: readonly PortfolioTaxImportBatchWithRows[] = [];

/**
 * Renders manual fiscal-history entries that can improve account tax estimates.
 *
 * @param props Account, positions, existing tax history, and read-only state.
 * @returns Fiscal-history card for the account detail page.
 */
export function AccountTaxHistoryCard({
  account,
  embedded = false,
  importBatches,
  positions,
  readOnly,
  taxLots,
}: AccountTaxHistoryCardProps) {
  const kindOptions = getTaxHistoryKindOptions(account.kind);
  const importConfig = getTaxImportConfig(account.kind);

  if (kindOptions.length === 0 && !importConfig) {
    return null;
  }

  const content = (
    <div className="space-y-4">
      <AccountTaxHistoryHeader embedded={embedded} />

      <TaxHistorySummary taxLots={taxLots} />

      <Accordion className="gap-2">
        <AccordionItem
          className="rounded-xl border border-border/70 bg-muted/20 px-4"
          value="history"
        >
          <AccordionTrigger className="py-3 hover:no-underline">
            <span className="flex flex-col gap-1">
              <span>Données déjà utilisées</span>
              <span className="text-xs font-normal text-muted-foreground">
                {formatTaxHistorySummary(taxLots)}
              </span>
            </span>
          </AccordionTrigger>
          <AccordionContent className="pb-4">
            <AccountTaxHistoryList
              accountId={account.id}
              readOnly={readOnly}
              taxLots={taxLots}
            />
          </AccordionContent>
        </AccordionItem>

        {readOnly ? null : (
          <AccordionItem
            className="rounded-xl border border-border/70 bg-muted/20 px-4"
            value="form"
          >
            <AccordionTrigger className="py-3 hover:no-underline">
              <span className="flex flex-col gap-1">
                <span>Compléter l’historique fiscal</span>
                <span className="text-xs font-normal text-muted-foreground">
                  À utiliser seulement si certaines données ne peuvent pas être
                  reconstruites automatiquement.
                </span>
              </span>
            </AccordionTrigger>
            <AccordionContent className="pb-4">
              <AccountTaxHistoryForm
                accountId={account.id}
                kindOptions={kindOptions}
                positions={positions}
              />
            </AccordionContent>
          </AccordionItem>
        )}

        {importConfig ? (
          <LazyAccountTaxImportAccordion
            account={account}
            importBatches={importBatches}
            importTitle={importConfig.title}
            readOnly={readOnly}
          />
        ) : null}
      </Accordion>
    </div>
  );

  if (embedded) {
    return (
      <section id="tax-history" className="scroll-mt-24">
        {content}
      </section>
    );
  }

  return (
    <Card id="tax-history" className="scroll-mt-24 px-6 py-6">
      {content}
    </Card>
  );
}

function LazyAccountTaxImportAccordion({
  account,
  importBatches,
  importTitle,
  readOnly,
}: {
  account: Pick<PortfolioAccountSummary, 'id' | 'kind'>;
  importBatches: readonly PortfolioTaxImportBatchWithRows[] | undefined;
  importTitle: string;
  readOnly: boolean;
}) {
  const [isLoadingImportBatches, startLoadingImportBatches] = useTransition();
  const [importBatchState, setImportBatchState] =
    useState<LoadPortfolioTaxImportBatchesActionResult | null>(
      importBatches
        ? {
            currentPage: 1,
            importBatches: [...importBatches],
            pageCount: 1,
            status: 'success',
            totalCount: importBatches.length,
          }
        : null,
    );
  const currentImportBatches =
    importBatchState?.status === 'success'
      ? importBatchState.importBatches
      : EMPTY_IMPORT_BATCHES;

  function loadImportBatchesIfNeeded({
    force = false,
    page = importBatchState?.status === 'success'
      ? importBatchState.currentPage
      : 1,
  } = {}) {
    if (!force && importBatchState?.status === 'success') {
      return;
    }

    startLoadingImportBatches(() => {
      void loadPortfolioTaxImportBatchesAction({
        accountId: account.id,
        page,
      })
        .then(setImportBatchState)
        .catch(() =>
          setImportBatchState({
            message:
              'Les imports fiscaux de ce compte ne sont pas accessibles.',
            status: 'error',
          }),
        );
    });
  }

  return (
    <AccordionItem
      className="rounded-xl border border-border/70 bg-muted/20 px-4"
      value="import"
    >
      <AccordionTrigger
        className="py-3 hover:no-underline"
        onClick={() => loadImportBatchesIfNeeded()}
      >
        <span className="flex flex-col gap-1">
          <span>Importer un fichier</span>
          <span className="text-xs font-normal text-muted-foreground">
            {importTitle}
          </span>
        </span>
      </AccordionTrigger>
      <AccordionContent className="pb-4">
        {isLoadingImportBatches ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <LoadingSpinner className="size-4" />
            Chargement des imports fiscaux...
          </div>
        ) : importBatchState?.status === 'error' ? (
          <p className="text-sm text-destructive">{importBatchState.message}</p>
        ) : (
          <AccountTaxImportContent
            account={account}
            importBatches={currentImportBatches}
            onImportStaged={() => loadImportBatchesIfNeeded({ force: true })}
            onImportBatchPageChange={(page) =>
              loadImportBatchesIfNeeded({ force: true, page })
            }
            pagination={
              importBatchState?.status === 'success'
                ? {
                    currentPage: importBatchState.currentPage,
                    pageCount: importBatchState.pageCount,
                    totalCount: importBatchState.totalCount,
                  }
                : undefined
            }
            readOnly={readOnly}
          />
        )}
      </AccordionContent>
    </AccordionItem>
  );
}

/**
 * Checks whether the account kind has fiscal history or import surfaces.
 *
 * @param accountKind Account wrapper kind.
 * @returns True when the fiscal-history card can render content.
 */
export function supportsPortfolioAccountTaxHistory(
  accountKind: PortfolioAccountSummary['kind'],
) {
  return (
    getTaxHistoryKindOptions(accountKind).length > 0 ||
    Boolean(getTaxImportConfig(accountKind))
  );
}

function AccountTaxHistoryHeader({ embedded }: { embedded: boolean }) {
  return (
    <div className="space-y-2">
      {embedded ? null : <CardLabel>Fiscalité</CardLabel>}
      {embedded ? (
        <h3 className="text-lg font-semibold tracking-tight text-white">
          Données fiscales utilisées pour l’estimation
        </h3>
      ) : (
        <CardTitle size="lg">
          Données fiscales utilisées pour l’estimation
        </CardTitle>
      )}
      <CardDescription>
        Ajoutez uniquement les informations que Patriviz ne peut pas
        reconstruire depuis les opérations du compte. Pour un PEA ou un CTO
        suivi entièrement dans Patriviz, ces données sont normalement déduites
        automatiquement ; renseignez-les surtout si l’historique d’achat est
        incomplet, par exemple après un transfert entrant.
      </CardDescription>
    </div>
  );
}

function TaxHistorySummary({
  taxLots,
}: {
  taxLots: readonly PortfolioTaxLotSummary[];
}) {
  const chips = getTaxHistorySummaryChips(taxLots);

  return (
    <div className="flex flex-wrap gap-2 text-xs">
      {chips.map((chip) => (
        <span
          className="rounded-full bg-muted px-3 py-1 font-medium text-muted-foreground"
          key={chip}
        >
          {chip}
        </span>
      ))}
    </div>
  );
}

function AccountTaxHistoryForm({
  accountId,
  kindOptions,
  positions,
}: {
  accountId: string;
  kindOptions: readonly TaxHistoryKindOption[];
  positions: readonly PortfolioPositionSummary[];
}) {
  const dateId = useId();
  const kindId = useId();
  const positionId = useId();
  const productTypeId = useId();
  const amountId = useId();
  const feeId = useId();
  const globalAcquisitionCostId = useId();
  const globalPortfolioValueBeforeDisposalId = useId();
  const quantityId = useId();
  const notesId = useId();
  const formFields = useTaxHistoryFormFields({
    acquiredAt: getTodayDateInputValue(),
    amount: '',
    availableAt: '',
    feeAmount: '',
    globalAcquisitionCostAmount: '',
    globalPortfolioValueBeforeDisposalAmount: '',
    kind: kindOptions[0]?.kind ?? '',
    notes: '',
    portfolioPositionId: '',
    productType: getDefaultProductType(kindOptions[0]?.kind ?? ''),
    quantity: '',
  });
  const [state, formAction, pending] = useActionState(
    createPortfolioTaxHistoryAction,
    INITIAL_TAX_HISTORY_FORM_STATE,
  );
  const selectedOption = kindOptions.find(
    (option) => option.kind === formFields.values.kind,
  );
  const amountFieldName = getAmountFieldName(formFields.values.kind);
  const disabled = pending;

  useActionStateFeedback(state, {
    onSuccess: () => {
      queueMicrotask(() => {
        formFields.resetAfterCreateSuccess();
      });
    },
  });

  return (
    <form action={formAction} className="grid gap-4 lg:grid-cols-2">
      <input type="hidden" name="accountId" value={accountId} />
      <input type="hidden" name="kind" value={formFields.values.kind} />
      <input
        type="hidden"
        name={amountFieldName}
        value={formFields.values.amount}
      />
      <input
        type="hidden"
        name="feeAmount"
        value={formFields.values.feeAmount}
      />
      <input
        type="hidden"
        name="globalAcquisitionCostAmount"
        value={formFields.values.globalAcquisitionCostAmount}
      />
      <input
        type="hidden"
        name="globalPortfolioValueBeforeDisposalAmount"
        value={formFields.values.globalPortfolioValueBeforeDisposalAmount}
      />
      <input type="hidden" name="quantity" value={formFields.values.quantity} />
      <input
        type="hidden"
        name="portfolioPositionId"
        value={formFields.values.portfolioPositionId}
      />
      <input
        type="hidden"
        name="productType"
        value={formFields.values.productType}
      />
      <input
        type="hidden"
        name="taxRegime"
        value={getTaxRegime(formFields.values.kind)}
      />

      <TaxHistoryKindField
        disabled={disabled}
        id={kindId}
        kindOptions={kindOptions}
        onValueChange={formFields.changeKind}
        value={formFields.values.kind}
      />

      <PortfolioDateField
        ariaLabel="Date de la donnée fiscale"
        describedBy={state.dateError ? `${dateId}-error` : undefined}
        disabled={disabled}
        hiddenInputName="acquiredAt"
        invalid={Boolean(state.dateError)}
        label="Date"
        value={formFields.values.acquiredAt}
        onChange={formFields.setters.setAcquiredAt}
      />
      {state.dateError ? (
        <p
          id={`${dateId}-error`}
          className="text-sm text-destructive lg:col-span-2"
        >
          {state.dateError}
        </p>
      ) : null}

      <AvailabilityDateField
        dateError={state.dateError}
        disabled={disabled}
        kind={formFields.values.kind}
        onValueChange={formFields.setters.setAvailableAt}
        value={formFields.values.availableAt}
      />

      {requiresPosition(formFields.values.kind) ? (
        <PositionField
          disabled={disabled}
          id={positionId}
          onValueChange={formFields.setters.setPortfolioPositionId}
          positions={positions}
          value={formFields.values.portfolioPositionId}
        />
      ) : null}

      <ProductTypeField
        disabled={disabled}
        id={productTypeId}
        kind={formFields.values.kind}
        onValueChange={formFields.setters.setProductType}
        value={formFields.values.productType}
      />

      <AmountField
        disabled={disabled}
        error={state.amountError}
        help={selectedOption?.help ?? ''}
        id={amountId}
        label={getAmountLabel(formFields.values.kind)}
        onValueChange={formFields.setters.setAmount}
        value={formFields.values.amount}
      />

      <FeeAmountField
        disabled={disabled}
        id={feeId}
        kind={formFields.values.kind}
        onValueChange={formFields.setters.setFeeAmount}
        value={formFields.values.feeAmount}
      />

      <CryptoDisposalFormulaFields
        disabled={disabled}
        globalAcquisitionCostAmount={
          formFields.values.globalAcquisitionCostAmount
        }
        globalAcquisitionCostId={globalAcquisitionCostId}
        globalPortfolioValueBeforeDisposalAmount={
          formFields.values.globalPortfolioValueBeforeDisposalAmount
        }
        globalPortfolioValueBeforeDisposalId={
          globalPortfolioValueBeforeDisposalId
        }
        kind={formFields.values.kind}
        onGlobalAcquisitionCostChange={
          formFields.setters.setGlobalAcquisitionCostAmount
        }
        onGlobalPortfolioValueBeforeDisposalChange={
          formFields.setters.setGlobalPortfolioValueBeforeDisposalAmount
        }
      />

      {requiresQuantity(formFields.values.kind) ? (
        <QuantityField
          disabled={disabled}
          error={state.quantityError}
          id={quantityId}
          onValueChange={formFields.setters.setQuantity}
          value={formFields.values.quantity}
        />
      ) : null}

      <div className="space-y-2 lg:col-span-2">
        <FormFieldLabel htmlFor={notesId} optional>
          Note
        </FormFieldLabel>
        <Input
          id={notesId}
          name="notes"
          maxLength={500}
          placeholder="Ex. Donnée reprise du relevé annuel"
          value={formFields.values.notes}
          onChange={(event) => formFields.setters.setNotes(event.target.value)}
          disabled={disabled}
        />
      </div>

      <div className="flex items-end lg:col-span-2">
        <ActionButton
          type="submit"
          variant="primary"
          disabled={disabled}
          iconStart={
            pending ? (
              <LoadingSpinner />
            ) : (
              <Plus aria-hidden="true" className="h-4 w-4" />
            )
          }
        >
          Ajouter
        </ActionButton>
      </div>
    </form>
  );
}

function TaxHistoryKindField({
  disabled,
  id,
  kindOptions,
  onValueChange,
  value,
}: {
  disabled: boolean;
  id: string;
  kindOptions: readonly TaxHistoryKindOption[];
  onValueChange: (value: PortfolioTaxLotKind) => void;
  value: string;
}) {
  return (
    <div className="space-y-2">
      <FormFieldLabel htmlFor={id}>Type de donnée</FormFieldLabel>
      <Select
        value={value}
        onValueChange={(nextValue) =>
          onValueChange(nextValue as PortfolioTaxLotKind)
        }
      >
        <SelectTrigger
          id={id}
          className="w-full border-border bg-muted px-3.5 text-white hover:bg-app-fill-hover"
          disabled={disabled}
          size="lg"
        >
          <SelectValue placeholder="Choisir un type">
            {kindOptions.find((option) => option.kind === value)?.label}
          </SelectValue>
        </SelectTrigger>
        <SelectContent className="rounded-xl border-border bg-card text-white">
          {kindOptions.map((option) => (
            <SelectItem key={option.kind} value={option.kind} size="lg">
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function PositionField({
  disabled,
  id,
  onValueChange,
  positions,
  value,
}: {
  disabled: boolean;
  id: string;
  onValueChange: (value: string) => void;
  positions: readonly PortfolioPositionSummary[];
  value: string;
}) {
  return (
    <div className="space-y-2">
      <FormFieldLabel htmlFor={id} optional>
        Position concernée
      </FormFieldLabel>
      <Select
        value={value}
        onValueChange={(nextValue) => onValueChange(nextValue ?? '')}
      >
        <SelectTrigger
          id={id}
          className="w-full border-border bg-muted px-3.5 text-white hover:bg-app-fill-hover"
          disabled={disabled}
          size="lg"
        >
          <SelectValue placeholder="Compte entier">
            {positions.find((position) => position.id === value)?.label ??
              'Compte entier'}
          </SelectValue>
        </SelectTrigger>
        <SelectContent className="rounded-xl border-border bg-card text-white">
          <SelectItem value="" size="lg">
            Compte entier
          </SelectItem>
          {positions.map((position) => (
            <SelectItem key={position.id} value={position.id} size="lg">
              {position.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function ProductTypeField({
  disabled,
  id,
  kind,
  onValueChange,
  value,
}: {
  disabled: boolean;
  id: string;
  kind: string;
  onValueChange: (value: string) => void;
  value: string;
}) {
  if (!supportsProductType(kind)) {
    return null;
  }

  return (
    <div className="space-y-2">
      <FormFieldLabel htmlFor={id}>Support du contrat</FormFieldLabel>
      <Select
        value={value}
        onValueChange={(nextValue) => onValueChange(nextValue ?? '')}
      >
        <SelectTrigger
          id={id}
          className="w-full border-border bg-muted px-3.5 text-white hover:bg-app-fill-hover"
          disabled={disabled}
          size="lg"
        >
          <SelectValue placeholder="Choisir le support">
            {getProductTypeLabel(value)}
          </SelectValue>
        </SelectTrigger>
        <SelectContent className="rounded-xl border-border bg-card text-white">
          {LIFE_INSURANCE_PRODUCT_TYPE_OPTIONS.map((option) => (
            <SelectItem key={option.value} value={option.value} size="lg">
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function AmountField({
  disabled,
  error,
  help,
  id,
  label,
  onValueChange,
  value,
}: {
  disabled: boolean;
  error: string | null;
  help: string;
  id: string;
  label: string;
  onValueChange: (value: string) => void;
  value: string;
}) {
  return (
    <div className="space-y-2">
      <FormFieldLabel htmlFor={id} required>
        {label}
      </FormFieldLabel>
      <Input
        id={id}
        inputMode="decimal"
        min="0.01"
        step="0.01"
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        aria-describedby={error ? `${id}-error` : `${id}-help`}
        aria-invalid={Boolean(error)}
        disabled={disabled}
        placeholder="Ex. 1000.00"
      />
      <p id={`${id}-help`} className="text-sm text-muted-foreground">
        {help}
      </p>
      {error ? (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function OptionalMoneyField({
  disabled,
  help,
  id,
  label,
  onValueChange,
  value,
}: {
  disabled: boolean;
  help: string;
  id: string;
  label: string;
  onValueChange: (value: string) => void;
  value: string;
}) {
  return (
    <div className="space-y-2">
      <FormFieldLabel htmlFor={id} optional>
        {label}
      </FormFieldLabel>
      <Input
        id={id}
        inputMode="decimal"
        min="0.01"
        step="0.01"
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        aria-describedby={`${id}-help`}
        disabled={disabled}
        placeholder="Ex. 12.50"
      />
      <p id={`${id}-help`} className="text-sm text-muted-foreground">
        {help}
      </p>
    </div>
  );
}

function FeeAmountField({
  disabled,
  id,
  kind,
  onValueChange,
  value,
}: {
  disabled: boolean;
  id: string;
  kind: string;
  onValueChange: (value: string) => void;
  value: string;
}) {
  if (!supportsFeeAmount(kind)) {
    return null;
  }

  return (
    <OptionalMoneyField
      disabled={disabled}
      help="Frais directement liés à cette opération, si connus."
      id={id}
      label="Frais"
      onValueChange={onValueChange}
      value={value}
    />
  );
}

function CryptoDisposalFormulaFields({
  disabled,
  globalAcquisitionCostAmount,
  globalAcquisitionCostId,
  globalPortfolioValueBeforeDisposalAmount,
  globalPortfolioValueBeforeDisposalId,
  kind,
  onGlobalAcquisitionCostChange,
  onGlobalPortfolioValueBeforeDisposalChange,
}: {
  disabled: boolean;
  globalAcquisitionCostAmount: string;
  globalAcquisitionCostId: string;
  globalPortfolioValueBeforeDisposalAmount: string;
  globalPortfolioValueBeforeDisposalId: string;
  kind: string;
  onGlobalAcquisitionCostChange: (value: string) => void;
  onGlobalPortfolioValueBeforeDisposalChange: (value: string) => void;
}) {
  if (kind !== PORTFOLIO_TAX_LOT_KINDS.cryptoDisposal) {
    return null;
  }

  return (
    <>
      <OptionalMoneyField
        disabled={disabled}
        help="Coût total d’acquisition du portefeuille crypto avant cette cession."
        id={globalAcquisitionCostId}
        label="Prix total d’acquisition du portefeuille crypto"
        onValueChange={onGlobalAcquisitionCostChange}
        value={globalAcquisitionCostAmount}
      />
      <OptionalMoneyField
        disabled={disabled}
        help="Valeur globale du portefeuille crypto juste avant cette cession."
        id={globalPortfolioValueBeforeDisposalId}
        label="Valeur globale du portefeuille avant cession"
        onValueChange={onGlobalPortfolioValueBeforeDisposalChange}
        value={globalPortfolioValueBeforeDisposalAmount}
      />
    </>
  );
}

function QuantityField({
  disabled,
  error,
  id,
  onValueChange,
  value,
}: {
  disabled: boolean;
  error: string | null;
  id: string;
  onValueChange: (value: string) => void;
  value: string;
}) {
  return (
    <div className="space-y-2">
      <FormFieldLabel htmlFor={id} optional>
        Quantité
      </FormFieldLabel>
      <Input
        id={id}
        inputMode="decimal"
        min="0.00000001"
        step="any"
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        aria-describedby={error ? `${id}-error` : undefined}
        aria-invalid={Boolean(error)}
        disabled={disabled}
        placeholder="Ex. 10"
      />
      {error ? (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function AvailabilityDateField({
  dateError,
  disabled,
  kind,
  onValueChange,
  value,
}: {
  dateError: string | null;
  disabled: boolean;
  kind: string;
  onValueChange: (value: string) => void;
  value: string;
}) {
  const availabilityDateId = useId();

  if (!requiresAvailabilityDate(kind)) {
    return null;
  }

  return (
    <div className="space-y-2">
      <PortfolioDateField
        ariaLabel="Date de disponibilité"
        describedBy={dateError ? `${availabilityDateId}-error` : undefined}
        disabled={disabled}
        hiddenInputName="availableAt"
        invalid={Boolean(dateError)}
        label="Date de disponibilité"
        value={value}
        onChange={onValueChange}
      />
      {dateError ? (
        <p
          id={`${availabilityDateId}-error`}
          className="text-sm text-destructive"
        >
          {dateError}
        </p>
      ) : null}
    </div>
  );
}

function AccountTaxHistoryList({
  accountId,
  readOnly,
  taxLots,
}: {
  accountId: string;
  readOnly: boolean;
  taxLots: readonly PortfolioTaxLotSummary[];
}) {
  if (taxLots.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Aucun historique fiscal détaillé n’est encore disponible pour ce compte.
      </p>
    );
  }

  return (
    <ul className="space-y-3">
      {taxLots.map((taxLot) => (
        <li
          key={taxLot.id}
          className="relative overflow-hidden rounded-xl border border-border/80 bg-app-surface-raised/70 shadow-sm shadow-black/10"
        >
          <div className="absolute inset-y-0 left-0 w-1 bg-accent/55" />
          <div className="flex flex-col gap-3 border-b border-border/70 bg-card/70 px-4 py-4 pl-5 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-2">
              <p className="text-sm font-semibold text-white">
                {getTaxLotKindLabel(taxLot.kind)}
              </p>
              <p className="text-xs leading-5 text-muted-foreground">
                Date de référence : {formatDate(taxLot.acquiredAt)}
              </p>
            </div>
            {readOnly ? null : (
              <div className="flex flex-wrap gap-2">
                <EditTaxHistoryDialog accountId={accountId} taxLot={taxLot} />
                <DeleteTaxHistoryButton
                  accountId={accountId}
                  taxLotId={taxLot.id}
                />
              </div>
            )}
          </div>

          <div className="px-4 py-4 pl-5">
            <TaxLotAmountSummary taxLot={taxLot} />

            {taxLot.notes ? (
              <p className="mt-3 rounded-lg border border-border/60 bg-app-surface-raised/80 px-3 py-2 text-xs leading-5 text-muted-foreground">
                {taxLot.notes}
              </p>
            ) : null}
          </div>
        </li>
      ))}
    </ul>
  );
}

function EditTaxHistoryDialog({
  accountId,
  taxLot,
}: {
  accountId: string;
  taxLot: PortfolioTaxLotSummary;
}) {
  return (
    <Dialog>
      <DialogTrigger
        render={
          <ActionButton
            type="button"
            variant="subtle"
            size="compact"
            iconStart={<Pencil aria-hidden="true" className="h-4 w-4" />}
          >
            Modifier
          </ActionButton>
        }
      />
      <DialogContent className="w-[min(92vw,44rem)]">
        <DialogFormHeader
          label="Fiscalité"
          title="Modifier la donnée fiscale"
          description="Ajustez uniquement cette donnée d’historique fiscal. Le calcul fiscal sera recalculé à partir des informations enregistrées."
        />
        <div className="mt-6">
          <EditTaxHistoryForm accountId={accountId} taxLot={taxLot} />
        </div>
      </DialogContent>
    </Dialog>
  );
}

function TaxLotAmountSummary({ taxLot }: { taxLot: PortfolioTaxLotSummary }) {
  const items = getTaxLotAmountSummaryItems(taxLot);

  if (items.length === 0) {
    return null;
  }

  return (
    <dl className="mt-3 grid gap-2 sm:grid-cols-2">
      {items.map((item) => (
        <div
          className="rounded-lg border border-border/70 bg-app-surface-raised/70 px-3 py-2"
          key={item.label}
        >
          <dt className="text-[0.68rem] font-semibold uppercase tracking-[0.14em] text-app-text-subtle">
            {item.label}
          </dt>
          <dd className="mt-1 font-mono text-sm font-semibold tabular-nums text-zinc-100">
            {item.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function formatTaxHistorySummary(taxLots: readonly PortfolioTaxLotSummary[]) {
  if (taxLots.length === 0) {
    return 'Aucune donnée fiscale détaillée renseignée.';
  }

  return `${taxLots.length} élément${taxLots.length > 1 ? 's' : ''} d’historique fiscal utilisé${taxLots.length > 1 ? 's' : ''}.`;
}

function getTaxHistorySummaryChips(taxLots: readonly PortfolioTaxLotSummary[]) {
  if (taxLots.length === 0) {
    return ['Aucune donnée fiscale détaillée'];
  }

  const chips = [formatTaxHistorySummary(taxLots)];
  const costBasisCount = taxLots.filter(
    (taxLot) => taxLot.costBasisAmount !== null,
  ).length;
  const taxableProductCount = taxLots.filter(
    (taxLot) => taxLot.taxableProductAmount !== null,
  ).length;
  const socialContributionsPaidCount = taxLots.filter(
    (taxLot) => taxLot.socialContributionsPaidAmount !== null,
  ).length;
  const availableCount = taxLots.filter(
    (taxLot) => taxLot.availableAt !== null,
  ).length;

  if (costBasisCount > 0) {
    chips.push(`${costBasisCount} prix de revient`);
  }

  if (taxableProductCount > 0) {
    chips.push(`${taxableProductCount} produits taxables`);
  }

  if (socialContributionsPaidCount > 0) {
    chips.push(`${socialContributionsPaidCount} prélèvements déjà payés`);
  }

  if (availableCount > 0) {
    chips.push(
      `${availableCount} date${availableCount > 1 ? 's' : ''} de disponibilité`,
    );
  }

  return chips;
}

function DeleteTaxHistoryButton({
  accountId,
  taxLotId,
}: {
  accountId: string;
  taxLotId: string;
}) {
  const [requestedOpen, setRequestedOpen] = useState(false);
  const [state, formAction, pending] = useActionState(
    deletePortfolioTaxHistoryAction,
    INITIAL_DELETE_TAX_HISTORY_STATE,
  );
  const open = requestedOpen && state.status !== 'success';

  useActionStateFeedback(state);

  return (
    <AlertDialog open={open} onOpenChange={setRequestedOpen}>
      <ActionButton
        type="button"
        variant="destructive"
        size="compact"
        onClick={() => setRequestedOpen(true)}
        iconStart={<Trash2 aria-hidden="true" className="h-4 w-4" />}
      >
        Supprimer
      </ActionButton>

      <AlertDialogContent>
        <AlertDialogDangerHeader
          title="Supprimer cette donnée fiscale ?"
          description="Cette donnée ne sera plus utilisée dans l’estimation fiscale de ce compte."
        />

        <AlertDialogFooter>
          <AlertDialogCancelButton>Annuler</AlertDialogCancelButton>

          <form action={formAction}>
            <input type="hidden" name="accountId" value={accountId} />
            <input type="hidden" name="taxLotId" value={taxLotId} />
            <ActionButton
              type="submit"
              variant="destructive"
              className="w-full sm:w-auto"
              disabled={pending}
              iconStart={
                pending ? (
                  <LoadingSpinner className="text-red-200" />
                ) : (
                  <Trash2 aria-hidden="true" className="h-4 w-4" />
                )
              }
            >
              {pending ? 'Suppression...' : 'Confirmer'}
            </ActionButton>
          </form>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function EditTaxHistoryForm({
  accountId,
  taxLot,
}: {
  accountId: string;
  taxLot: PortfolioTaxLotSummary;
}) {
  const dateId = useId();
  const amountId = useId();
  const feeId = useId();
  const globalAcquisitionCostId = useId();
  const globalPortfolioValueBeforeDisposalId = useId();
  const quantityId = useId();
  const productTypeId = useId();
  const notesId = useId();
  const formFields = useTaxHistoryFormFields({
    acquiredAt: getDateInputValue(taxLot.acquiredAt),
    amount: getTaxLotAmountValue(taxLot),
    availableAt: taxLot.availableAt
      ? getDateInputValue(taxLot.availableAt)
      : '',
    feeAmount: taxLot.feeAmount ?? '',
    globalAcquisitionCostAmount: getCryptoDisposalMetadataValue(
      taxLot,
      'globalAcquisitionCostAmount',
    ),
    globalPortfolioValueBeforeDisposalAmount: getCryptoDisposalMetadataValue(
      taxLot,
      'globalPortfolioValueBeforeDisposalAmount',
    ),
    kind: taxLot.kind,
    notes: taxLot.notes ?? '',
    portfolioPositionId: taxLot.portfolioPositionId ?? '',
    productType: taxLot.productType ?? getDefaultProductType(taxLot.kind),
    quantity: taxLot.quantity ?? '',
  });
  const [state, formAction, pending] = useActionState(
    updatePortfolioTaxHistoryAction,
    INITIAL_TAX_HISTORY_FORM_STATE,
  );
  const amountFieldName = getAmountFieldName(taxLot.kind);

  useActionStateFeedback(state);

  return (
    <form
      action={formAction}
      className="grid gap-4 rounded-xl border border-border/60 bg-muted/30 p-4 lg:grid-cols-2"
    >
      <input type="hidden" name="accountId" value={accountId} />
      <input type="hidden" name="taxLotId" value={taxLot.id} />
      <input type="hidden" name="kind" value={taxLot.kind} />
      <input
        type="hidden"
        name={amountFieldName}
        value={formFields.values.amount}
      />
      <input
        type="hidden"
        name="feeAmount"
        value={formFields.values.feeAmount}
      />
      <input
        type="hidden"
        name="globalAcquisitionCostAmount"
        value={formFields.values.globalAcquisitionCostAmount}
      />
      <input
        type="hidden"
        name="globalPortfolioValueBeforeDisposalAmount"
        value={formFields.values.globalPortfolioValueBeforeDisposalAmount}
      />
      <input type="hidden" name="quantity" value={formFields.values.quantity} />
      <input
        type="hidden"
        name="portfolioPositionId"
        value={formFields.values.portfolioPositionId}
      />
      <input
        type="hidden"
        name="productType"
        value={formFields.values.productType}
      />
      <input type="hidden" name="taxRegime" value={taxLot.taxRegime} />

      <PortfolioDateField
        ariaLabel="Date de la donnée fiscale"
        describedBy={state.dateError ? `${dateId}-error` : undefined}
        disabled={pending}
        hiddenInputName="acquiredAt"
        invalid={Boolean(state.dateError)}
        label="Date"
        value={formFields.values.acquiredAt}
        onChange={formFields.setters.setAcquiredAt}
      />
      {state.dateError ? (
        <p id={`${dateId}-error`} className="text-sm text-destructive">
          {state.dateError}
        </p>
      ) : null}

      <AvailabilityDateField
        dateError={state.dateError}
        disabled={pending}
        kind={taxLot.kind}
        onValueChange={formFields.setters.setAvailableAt}
        value={formFields.values.availableAt}
      />

      <AmountField
        disabled={pending}
        error={state.amountError}
        help={getTaxLotKindHelp(taxLot.kind)}
        id={amountId}
        label={getAmountLabel(taxLot.kind)}
        onValueChange={formFields.setters.setAmount}
        value={formFields.values.amount}
      />

      <ProductTypeField
        disabled={pending}
        id={productTypeId}
        kind={taxLot.kind}
        onValueChange={formFields.setters.setProductType}
        value={formFields.values.productType}
      />

      <FeeAmountField
        disabled={pending}
        id={feeId}
        kind={taxLot.kind}
        onValueChange={formFields.setters.setFeeAmount}
        value={formFields.values.feeAmount}
      />

      <CryptoDisposalFormulaFields
        disabled={pending}
        globalAcquisitionCostAmount={
          formFields.values.globalAcquisitionCostAmount
        }
        globalAcquisitionCostId={globalAcquisitionCostId}
        globalPortfolioValueBeforeDisposalAmount={
          formFields.values.globalPortfolioValueBeforeDisposalAmount
        }
        globalPortfolioValueBeforeDisposalId={
          globalPortfolioValueBeforeDisposalId
        }
        kind={taxLot.kind}
        onGlobalAcquisitionCostChange={
          formFields.setters.setGlobalAcquisitionCostAmount
        }
        onGlobalPortfolioValueBeforeDisposalChange={
          formFields.setters.setGlobalPortfolioValueBeforeDisposalAmount
        }
      />

      {requiresQuantity(taxLot.kind) ? (
        <QuantityField
          disabled={pending}
          error={state.quantityError}
          id={quantityId}
          onValueChange={formFields.setters.setQuantity}
          value={formFields.values.quantity}
        />
      ) : null}

      <div className="space-y-2 lg:col-span-2">
        <FormFieldLabel htmlFor={notesId} optional>
          Note
        </FormFieldLabel>
        <Input
          id={notesId}
          name="notes"
          maxLength={500}
          placeholder="Ex. Donnée reprise du relevé annuel"
          value={formFields.values.notes}
          onChange={(event) => formFields.setters.setNotes(event.target.value)}
          disabled={pending}
        />
      </div>

      <div className="flex items-end lg:col-span-2">
        <ActionButton
          type="submit"
          variant="primary"
          disabled={pending}
          iconStart={
            pending ? (
              <LoadingSpinner />
            ) : (
              <Save aria-hidden="true" className="h-4 w-4" />
            )
          }
        >
          Enregistrer
        </ActionButton>
      </div>
    </form>
  );
}

function getTaxHistoryKindOptions(
  accountKind: PortfolioAccountSummary['kind'],
): TaxHistoryKindOption[] {
  if (
    accountKind === PORTFOLIO_ACCOUNT_KINDS.brokerage ||
    accountKind === PORTFOLIO_ACCOUNT_KINDS.pea
  ) {
    return [
      {
        help: 'Coût d’acquisition des titres pour cette ligne, frais inclus si connus. À renseigner seulement si l’achat n’est pas déjà présent dans l’historique Patriviz.',
        kind: PORTFOLIO_TAX_LOT_KINDS.securityAcquisition,
        label: 'Prix de revient de titres',
      },
      {
        help: 'Part du coût d’acquisition consommée par une vente partielle ou totale, utile quand la vente vient d’un historique importé incomplet.',
        kind: PORTFOLIO_TAX_LOT_KINDS.securityDisposal,
        label: 'Cession de titres',
      },
      {
        help: 'Coût d’acquisition communiqué par l’établissement d’origine lors d’un transfert entrant.',
        kind: PORTFOLIO_TAX_LOT_KINDS.transferIn,
        label: 'Transfert entrant avec prix de revient',
      },
    ];
  }

  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.crypto) {
    return [
      {
        help: 'Prix d’acquisition total de l’actif crypto.',
        kind: PORTFOLIO_TAX_LOT_KINDS.cryptoAcquisition,
        label: 'Acquisition crypto',
      },
      {
        help: 'Montant encaissé lors d’une cession imposable crypto-fiat.',
        kind: PORTFOLIO_TAX_LOT_KINDS.cryptoDisposal,
        label: 'Cession crypto',
      },
      {
        help: 'Montant de la conversion crypto-crypto à conserver dans l’historique.',
        kind: PORTFOLIO_TAX_LOT_KINDS.cryptoConversion,
        label: 'Conversion crypto',
      },
    ];
  }

  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.lifeInsurance) {
    return [
      {
        help: `Prime versée avant le ${LIFE_INSURANCE_PREMIUM_REGIME_CUTOFF_DISPLAY}.`,
        kind: PORTFOLIO_TAX_LOT_KINDS.lifeInsurancePre2017Premium,
        label: `Prime avant ${LIFE_INSURANCE_PREMIUM_REGIME_CUTOFF_DISPLAY}`,
      },
      {
        help: `Prime versée à partir du ${LIFE_INSURANCE_PREMIUM_REGIME_CUTOFF_DISPLAY}.`,
        kind: PORTFOLIO_TAX_LOT_KINDS.lifeInsurancePost2017Premium,
        label: `Prime depuis ${LIFE_INSURANCE_PREMIUM_REGIME_CUTOFF_DISPLAY}`,
      },
      {
        help: 'Produits imposables du contrat indiqués par l’assureur.',
        kind: PORTFOLIO_TAX_LOT_KINDS.lifeInsuranceProduct,
        label: 'Produits taxables',
      },
      {
        help: 'Prélèvements sociaux déjà retenus par l’assureur.',
        kind: PORTFOLIO_TAX_LOT_KINDS.lifeInsuranceSocialContributionsPaid,
        label: 'Prélèvements sociaux déjà payés',
      },
    ];
  }

  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.per) {
    return [
      {
        help: 'Versement PER déduit du revenu imposable.',
        kind: PORTFOLIO_TAX_LOT_KINDS.perDeductedPayment,
        label: 'Versement PER déduit',
      },
      {
        help: 'Versement PER non déduit du revenu imposable.',
        kind: PORTFOLIO_TAX_LOT_KINDS.perNonDeductedPayment,
        label: 'Versement PER non déduit',
      },
      {
        help: 'Versement employeur affecté au PER.',
        kind: PORTFOLIO_TAX_LOT_KINDS.perEmployerPayment,
        label: 'Versement employeur',
      },
    ];
  }

  if (
    accountKind === PORTFOLIO_ACCOUNT_KINDS.pee ||
    accountKind === PORTFOLIO_ACCOUNT_KINDS.perco
  ) {
    return [
      {
        help: 'Versement, abondement ou participation affecté au plan.',
        kind: PORTFOLIO_TAX_LOT_KINDS.employeeSavingsPayment,
        label: 'Versement épargne salariale',
      },
      {
        help: 'Revenus ou plus-values indiqués par le gestionnaire.',
        kind: PORTFOLIO_TAX_LOT_KINDS.employeeSavingsProduct,
        label: 'Produits du plan',
      },
    ];
  }

  return [];
}

function getAmountFieldName(kind: string) {
  if (
    kind === PORTFOLIO_TAX_LOT_KINDS.securityAcquisition ||
    kind === PORTFOLIO_TAX_LOT_KINDS.securityDisposal ||
    kind === PORTFOLIO_TAX_LOT_KINDS.cryptoAcquisition ||
    kind === PORTFOLIO_TAX_LOT_KINDS.transferIn
  ) {
    return 'costBasisAmount';
  }

  if (
    kind === PORTFOLIO_TAX_LOT_KINDS.lifeInsuranceProduct ||
    kind === PORTFOLIO_TAX_LOT_KINDS.employeeSavingsProduct
  ) {
    return 'taxableProductAmount';
  }

  if (kind === PORTFOLIO_TAX_LOT_KINDS.lifeInsuranceSocialContributionsPaid) {
    return 'socialContributionsPaidAmount';
  }

  return 'amount';
}

function getAmountLabel(kind: string) {
  if (getAmountFieldName(kind) === 'costBasisAmount') {
    return 'Prix de revient';
  }

  if (kind === PORTFOLIO_TAX_LOT_KINDS.cryptoDisposal) {
    return 'Prix de cession';
  }

  if (kind === PORTFOLIO_TAX_LOT_KINDS.cryptoConversion) {
    return 'Montant converti';
  }

  if (getAmountFieldName(kind) === 'taxableProductAmount') {
    return 'Produits taxables';
  }

  if (getAmountFieldName(kind) === 'socialContributionsPaidAmount') {
    return 'Prélèvements sociaux payés';
  }

  return 'Montant';
}

function requiresPosition(kind: string) {
  return (
    kind === PORTFOLIO_TAX_LOT_KINDS.securityAcquisition ||
    kind === PORTFOLIO_TAX_LOT_KINDS.securityDisposal ||
    kind === PORTFOLIO_TAX_LOT_KINDS.cryptoAcquisition ||
    kind === PORTFOLIO_TAX_LOT_KINDS.transferIn
  );
}

function requiresQuantity(kind: string) {
  return (
    kind === PORTFOLIO_TAX_LOT_KINDS.securityAcquisition ||
    kind === PORTFOLIO_TAX_LOT_KINDS.securityDisposal ||
    kind === PORTFOLIO_TAX_LOT_KINDS.cryptoAcquisition ||
    kind === PORTFOLIO_TAX_LOT_KINDS.transferIn
  );
}

function requiresAvailabilityDate(kind: string) {
  return kind === PORTFOLIO_TAX_LOT_KINDS.employeeSavingsPayment;
}

function supportsFeeAmount(kind: string) {
  return (
    kind === PORTFOLIO_TAX_LOT_KINDS.securityAcquisition ||
    kind === PORTFOLIO_TAX_LOT_KINDS.securityDisposal ||
    kind === PORTFOLIO_TAX_LOT_KINDS.cryptoAcquisition ||
    kind === PORTFOLIO_TAX_LOT_KINDS.cryptoDisposal ||
    kind === PORTFOLIO_TAX_LOT_KINDS.cryptoConversion ||
    kind === PORTFOLIO_TAX_LOT_KINDS.transferIn
  );
}

function getDefaultProductType(kind: string) {
  if (
    kind === PORTFOLIO_TAX_LOT_KINDS.cryptoAcquisition ||
    kind === PORTFOLIO_TAX_LOT_KINDS.cryptoDisposal ||
    kind === PORTFOLIO_TAX_LOT_KINDS.cryptoConversion
  ) {
    return PORTFOLIO_TAX_LOT_PRODUCT_TYPES.cryptoAsset;
  }

  if (
    kind === PORTFOLIO_TAX_LOT_KINDS.securityAcquisition ||
    kind === PORTFOLIO_TAX_LOT_KINDS.securityDisposal ||
    kind === PORTFOLIO_TAX_LOT_KINDS.transferIn
  ) {
    return PORTFOLIO_TAX_LOT_PRODUCT_TYPES.security;
  }

  if (
    kind === PORTFOLIO_TAX_LOT_KINDS.employeeSavingsPayment ||
    kind === PORTFOLIO_TAX_LOT_KINDS.employeeSavingsProduct
  ) {
    return PORTFOLIO_TAX_LOT_PRODUCT_TYPES.employeeSavingsUnit;
  }

  if (supportsProductType(kind)) {
    return PORTFOLIO_TAX_LOT_PRODUCT_TYPES.unitLinked;
  }

  return '';
}

function supportsProductType(kind: string) {
  return (
    kind === PORTFOLIO_TAX_LOT_KINDS.lifeInsuranceProduct ||
    kind === PORTFOLIO_TAX_LOT_KINDS.lifeInsuranceSocialContributionsPaid
  );
}

function getProductTypeLabel(value: string) {
  return (
    LIFE_INSURANCE_PRODUCT_TYPE_OPTIONS.find((option) => option.value === value)
      ?.label ?? 'Unités de compte'
  );
}

function getTaxRegime(kind: string) {
  if (
    kind === PORTFOLIO_TAX_LOT_KINDS.securityDisposal ||
    kind === PORTFOLIO_TAX_LOT_KINDS.cryptoDisposal ||
    kind === PORTFOLIO_TAX_LOT_KINDS.cryptoConversion
  ) {
    return PORTFOLIO_TAX_LOT_REGIMES.capitalGains;
  }

  if (kind === PORTFOLIO_TAX_LOT_KINDS.lifeInsurancePre2017Premium) {
    return PORTFOLIO_TAX_LOT_REGIMES.lifeInsurancePre2017;
  }

  if (kind === PORTFOLIO_TAX_LOT_KINDS.lifeInsurancePost2017Premium) {
    return PORTFOLIO_TAX_LOT_REGIMES.lifeInsurancePost2017;
  }

  if (kind === PORTFOLIO_TAX_LOT_KINDS.perDeductedPayment) {
    return PORTFOLIO_TAX_LOT_REGIMES.deductedContribution;
  }

  if (kind === PORTFOLIO_TAX_LOT_KINDS.perNonDeductedPayment) {
    return PORTFOLIO_TAX_LOT_REGIMES.nonDeductedContribution;
  }

  if (kind === PORTFOLIO_TAX_LOT_KINDS.employeeSavingsPayment) {
    return PORTFOLIO_TAX_LOT_REGIMES.employeeSavingsLocked;
  }

  if (kind === PORTFOLIO_TAX_LOT_KINDS.employeeSavingsProduct) {
    return PORTFOLIO_TAX_LOT_REGIMES.socialContributionsOnly;
  }

  return '';
}

function getTaxLotKindLabel(kind: PortfolioTaxLotKind) {
  const option = ALL_KIND_OPTIONS.find((candidate) => candidate.kind === kind);

  return option?.label ?? kind;
}

function getTaxLotKindHelp(kind: PortfolioTaxLotKind) {
  const option = ALL_KIND_OPTIONS.find((candidate) => candidate.kind === kind);

  return option?.help ?? '';
}

function getTaxLotAmountValue(taxLot: PortfolioTaxLotSummary) {
  const amountFieldName = getAmountFieldName(taxLot.kind);

  if (amountFieldName === 'costBasisAmount') {
    return taxLot.costBasisAmount ?? '';
  }

  if (amountFieldName === 'taxableProductAmount') {
    return taxLot.taxableProductAmount ?? '';
  }

  if (amountFieldName === 'socialContributionsPaidAmount') {
    return taxLot.socialContributionsPaidAmount ?? '';
  }

  return taxLot.amount ?? '';
}

function getCryptoDisposalMetadataValue(
  taxLot: PortfolioTaxLotSummary,
  key:
    | 'globalAcquisitionCostAmount'
    | 'globalPortfolioValueBeforeDisposalAmount',
) {
  const value = taxLot.metadata?.cryptoDisposal?.[key];

  return typeof value === 'string' ? value : '';
}

function getDateInputValue(date: Date) {
  return date.toISOString().slice(0, 10);
}

function getTaxLotAmountSummaryItems(taxLot: PortfolioTaxLotSummary) {
  return [
    taxLot.amount
      ? { label: 'Montant', value: `${taxLot.amount} ${taxLot.currency}` }
      : null,
    taxLot.costBasisAmount
      ? {
          label: 'Prix de revient',
          value: `${taxLot.costBasisAmount} ${taxLot.currency}`,
        }
      : null,
    taxLot.feeAmount
      ? { label: 'Frais', value: `${taxLot.feeAmount} ${taxLot.currency}` }
      : null,
    taxLot.taxableProductAmount
      ? {
          label: 'Produits taxables',
          value: `${taxLot.taxableProductAmount} ${taxLot.currency}`,
        }
      : null,
    taxLot.socialContributionsPaidAmount
      ? {
          label: 'Prélèvements déjà payés',
          value: `${taxLot.socialContributionsPaidAmount} ${taxLot.currency}`,
        }
      : null,
    taxLot.quantity
      ? {
          label: 'Quantité',
          value: taxLot.quantity,
        }
      : null,
  ].filter((item): item is { label: string; value: string } => item !== null);
}

const ALL_KIND_OPTIONS = [
  ...getTaxHistoryKindOptions(PORTFOLIO_ACCOUNT_KINDS.brokerage),
  ...getTaxHistoryKindOptions(PORTFOLIO_ACCOUNT_KINDS.crypto),
  ...getTaxHistoryKindOptions(PORTFOLIO_ACCOUNT_KINDS.lifeInsurance),
  ...getTaxHistoryKindOptions(PORTFOLIO_ACCOUNT_KINDS.per),
  ...getTaxHistoryKindOptions(PORTFOLIO_ACCOUNT_KINDS.pee),
] as const;

const LIFE_INSURANCE_PRODUCT_TYPE_OPTIONS = [
  {
    label: 'Fonds euros',
    value: PORTFOLIO_TAX_LOT_PRODUCT_TYPES.euroFund,
  },
  {
    label: 'Unités de compte',
    value: PORTFOLIO_TAX_LOT_PRODUCT_TYPES.unitLinked,
  },
  {
    label: 'Autre / non précisé',
    value: PORTFOLIO_TAX_LOT_PRODUCT_TYPES.other,
  },
] as const;
