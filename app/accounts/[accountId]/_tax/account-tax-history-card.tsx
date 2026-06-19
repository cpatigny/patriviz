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
import { BILLING_PLANS, type BillingPlan } from '@/lib/billing/billing-plans';
import { isBillingQuotaErrorMessage } from '@/lib/billing/billing-quota-messages';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { PORTFOLIO_TAX_LOT_KINDS } from '@/lib/constants/portfolio';
import type {
  PortfolioAccountSummary,
  PortfolioPositionSummary,
  PortfolioTaxLotKind,
  PortfolioTaxLotSummary,
} from '@/lib/types/portfolio';
import type { PortfolioTaxImportBatchWithRows } from '@/lib/portfolio/tax/imports/portfolio-tax-import-repository';
import { useActionStateFeedback } from '@/lib/hooks/use-action-state-feedback';
import { BillingQuotaUpgradeDialogContent } from '../../billing-quota-upgrade-dialog-content';
import { useBillingQuotaDialogState } from '../../use-billing-quota-dialog-state';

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
import {
  getAmountFieldName,
  getAmountLabel,
  getCryptoDisposalMetadataValue,
  getDateInputValue,
  getDefaultProductType,
  getProductTypeLabel,
  getTaxHistoryKindOptions,
  getTaxLotAmountSummaryItems,
  getTaxLotAmountValue,
  getTaxLotKindHelp,
  getTaxLotKindLabel,
  getTaxRegime,
  LIFE_INSURANCE_PRODUCT_TYPE_OPTIONS,
  requiresAvailabilityDate,
  requiresPosition,
  requiresQuantity,
  supportsFeeAmount,
  supportsProductType,
  type TaxHistoryKindOption,
} from './account-tax-history-options';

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

type TaxHistoryFormFields = ReturnType<typeof useTaxHistoryFormFields>;

type AccountTaxHistoryCardProps = {
  account: Pick<PortfolioAccountSummary, 'id' | 'kind'>;
  currentPlan?: BillingPlan;
  embedded?: boolean;
  importBatches?: readonly PortfolioTaxImportBatchWithRows[] | undefined;
  positions: readonly PortfolioPositionSummary[];
  readOnly: boolean;
  taxHistoryLimitReached?: boolean;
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
  currentPlan = BILLING_PLANS.free,
  embedded = false,
  importBatches,
  positions,
  readOnly,
  taxHistoryLimitReached = false,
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

        {readOnly ? null : taxHistoryLimitReached ? (
          <TaxHistoryQuotaDialogTrigger currentPlan={currentPlan} />
        ) : (
          <AccordionItem
            className="rounded-xl border border-border/70 bg-muted/20 px-4"
            value="form"
          >
            <AccordionTrigger className="py-3 hover:no-underline">
              <span className="flex flex-col gap-1">
                <span>Compléter l’historique fiscal</span>
                <span className="text-xs font-normal text-muted-foreground">
                  Saisie manuelle incluse sur tous les plans, limitée à 100
                  lignes sur le plan Gratuit.
                </span>
              </span>
            </AccordionTrigger>
            <AccordionContent className="pb-4">
              <AccountTaxHistoryForm
                accountId={account.id}
                currentPlan={currentPlan}
                kindOptions={kindOptions}
                positions={positions}
              />
            </AccordionContent>
          </AccordionItem>
        )}

        {importConfig ? (
          <LazyAccountTaxImportAccordion
            account={account}
            currentPlan={currentPlan}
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

function TaxHistoryQuotaDialogTrigger({
  currentPlan,
}: {
  currentPlan: BillingPlan;
}) {
  return (
    <Dialog>
      <DialogTrigger className="flex w-full items-center justify-between rounded-xl border border-border/70 bg-muted/20 px-4 py-3 text-left transition-colors hover:bg-muted/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span className="flex flex-col gap-1">
          <span className="font-medium text-white">
            Compléter l’historique fiscal
          </span>
          <span className="text-xs font-normal text-muted-foreground">
            Saisie manuelle incluse sur tous les plans, limitée à 100 lignes sur
            le plan Gratuit.
          </span>
        </span>
      </DialogTrigger>
      <DialogContent>
        <BillingQuotaUpgradeDialogContent
          currentPlan={currentPlan}
          reason="taxHistoryEntries"
        />
      </DialogContent>
    </Dialog>
  );
}

function LazyAccountTaxImportAccordion({
  account,
  currentPlan,
  importBatches,
  importTitle,
  readOnly,
}: {
  account: Pick<PortfolioAccountSummary, 'id' | 'kind'>;
  currentPlan: BillingPlan;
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
            Chargement des imports fiscaux…
          </div>
        ) : importBatchState?.status === 'error' ? (
          <p className="text-sm text-destructive">{importBatchState.message}</p>
        ) : (
          <AccountTaxImportContent
            account={account}
            currentPlan={currentPlan}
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
  currentPlan,
  kindOptions,
  positions,
}: {
  accountId: string;
  currentPlan: BillingPlan;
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
    async (
      previousState: PortfolioTaxHistoryFormState,
      formData: FormData,
    ): Promise<PortfolioTaxHistoryFormState> => {
      return createPortfolioTaxHistoryAction(previousState, formData);
    },
    INITIAL_TAX_HISTORY_FORM_STATE,
  );
  const selectedOption = kindOptions.find(
    (option) => option.kind === formFields.values.kind,
  );
  const amountFieldName = getAmountFieldName(formFields.values.kind);
  const disabled = pending;
  const quotaDialog = useBillingQuotaDialogState(state);

  useActionStateFeedback(state, {
    onSuccess: () => {
      queueMicrotask(() => {
        formFields.resetAfterCreateSuccess();
      });
    },
  });

  return (
    <>
      <form
        action={formAction}
        className="grid gap-4 lg:grid-cols-2"
        onSubmit={quotaDialog.resetDismissal}
      >
        <TaxHistoryHiddenFields
          accountId={accountId}
          amountFieldName={amountFieldName}
          fields={formFields}
          kind={formFields.values.kind}
          taxRegime={getTaxRegime(formFields.values.kind)}
        />

        <TaxHistoryKindField
          disabled={disabled}
          id={kindId}
          kindOptions={kindOptions}
          onValueChange={formFields.changeKind}
          value={formFields.values.kind}
        />

        <AccountTaxHistoryFormFields
          amountHelp={selectedOption?.help ?? ''}
          amountId={amountId}
          dateId={dateId}
          disabled={disabled}
          feeId={feeId}
          formFields={formFields}
          globalAcquisitionCostId={globalAcquisitionCostId}
          globalPortfolioValueBeforeDisposalId={
            globalPortfolioValueBeforeDisposalId
          }
          positionId={positionId}
          positions={positions}
          productTypeId={productTypeId}
          quantityId={quantityId}
          state={state}
        />

        <TaxHistoryNotesField
          disabled={disabled}
          id={notesId}
          onValueChange={formFields.setters.setNotes}
          value={formFields.values.notes}
        />

        {state.status === 'error' &&
        state.message &&
        !isBillingQuotaErrorMessage(state.message) ? (
          <p className="text-sm text-destructive lg:col-span-2">
            {state.message}
          </p>
        ) : null}

        <TaxHistorySubmitButton icon="plus" pending={pending}>
          Ajouter
        </TaxHistorySubmitButton>
      </form>

      <Dialog open={quotaDialog.open} onOpenChange={quotaDialog.onOpenChange}>
        <DialogContent>
          <BillingQuotaUpgradeDialogContent
            currentPlan={currentPlan}
            reason="taxHistoryEntries"
          />
        </DialogContent>
      </Dialog>
    </>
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

function AccountTaxHistoryFormFields({
  amountHelp,
  amountId,
  dateId,
  disabled,
  feeId,
  formFields,
  globalAcquisitionCostId,
  globalPortfolioValueBeforeDisposalId,
  positionId,
  positions,
  productTypeId,
  quantityId,
  state,
}: {
  amountHelp: string;
  amountId: string;
  dateId: string;
  disabled: boolean;
  feeId: string;
  formFields: TaxHistoryFormFields;
  globalAcquisitionCostId: string;
  globalPortfolioValueBeforeDisposalId: string;
  positionId: string;
  positions: readonly PortfolioPositionSummary[];
  productTypeId: string;
  quantityId: string;
  state: PortfolioTaxHistoryFormState;
}) {
  return (
    <>
      <TaxHistoryDateField
        disabled={disabled}
        error={state.dateError}
        errorClassName="text-sm text-destructive lg:col-span-2"
        id={dateId}
        onValueChange={formFields.setters.setAcquiredAt}
        value={formFields.values.acquiredAt}
      />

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
        help={amountHelp}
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
    </>
  );
}

function TaxHistoryHiddenFields({
  accountId,
  amountFieldName,
  fields,
  kind,
  taxLotId,
  taxRegime,
}: {
  accountId: string;
  amountFieldName: string;
  fields: TaxHistoryFormFields;
  kind: string;
  taxLotId?: string;
  taxRegime: string;
}) {
  return (
    <>
      <input type="hidden" name="accountId" value={accountId} />
      {taxLotId ? (
        <input type="hidden" name="taxLotId" value={taxLotId} />
      ) : null}
      <input type="hidden" name="kind" value={kind} />
      <input
        type="hidden"
        name={amountFieldName}
        value={fields.values.amount}
      />
      <input type="hidden" name="feeAmount" value={fields.values.feeAmount} />
      <input
        type="hidden"
        name="globalAcquisitionCostAmount"
        value={fields.values.globalAcquisitionCostAmount}
      />
      <input
        type="hidden"
        name="globalPortfolioValueBeforeDisposalAmount"
        value={fields.values.globalPortfolioValueBeforeDisposalAmount}
      />
      <input type="hidden" name="quantity" value={fields.values.quantity} />
      <input
        type="hidden"
        name="portfolioPositionId"
        value={fields.values.portfolioPositionId}
      />
      <input
        type="hidden"
        name="productType"
        value={fields.values.productType}
      />
      <input type="hidden" name="taxRegime" value={taxRegime} />
    </>
  );
}

function TaxHistoryDateField({
  disabled,
  error,
  errorClassName,
  id,
  onValueChange,
  value,
}: {
  disabled: boolean;
  error: string | null;
  errorClassName: string;
  id: string;
  onValueChange: (value: string) => void;
  value: string;
}) {
  return (
    <>
      <PortfolioDateField
        ariaLabel="Date de la donnée fiscale"
        describedBy={error ? `${id}-error` : undefined}
        disabled={disabled}
        hiddenInputName="acquiredAt"
        invalid={Boolean(error)}
        label="Date"
        value={value}
        onChange={onValueChange}
      />
      {error ? (
        <p id={`${id}-error`} className={errorClassName}>
          {error}
        </p>
      ) : null}
    </>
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
        Support concerné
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

function TaxHistoryNotesField({
  disabled,
  id,
  onValueChange,
  value,
}: {
  disabled: boolean;
  id: string;
  onValueChange: (value: string) => void;
  value: string;
}) {
  return (
    <div className="space-y-2 lg:col-span-2">
      <FormFieldLabel htmlFor={id} optional>
        Note
      </FormFieldLabel>
      <Input
        id={id}
        name="notes"
        maxLength={500}
        placeholder="Ex. Donnée reprise du relevé annuel"
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        disabled={disabled}
      />
    </div>
  );
}

function TaxHistorySubmitButton({
  children,
  icon,
  pending,
}: {
  children: string;
  icon: 'plus' | 'save';
  pending: boolean;
}) {
  const Icon = icon === 'plus' ? Plus : Save;

  return (
    <div className="flex items-end lg:col-span-2">
      <ActionButton
        type="submit"
        variant="primary"
        disabled={pending}
        iconStart={
          pending ? (
            <LoadingSpinner />
          ) : (
            <Icon aria-hidden="true" className="h-4 w-4" />
          )
        }
      >
        {children}
      </ActionButton>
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
              {pending ? 'Suppression…' : 'Confirmer'}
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
      <TaxHistoryHiddenFields
        accountId={accountId}
        amountFieldName={amountFieldName}
        fields={formFields}
        kind={taxLot.kind}
        taxLotId={taxLot.id}
        taxRegime={taxLot.taxRegime}
      />

      <TaxHistoryDateField
        disabled={pending}
        error={state.dateError}
        errorClassName="text-sm text-destructive"
        id={dateId}
        onValueChange={formFields.setters.setAcquiredAt}
        value={formFields.values.acquiredAt}
      />
      <EditTaxHistoryFormFields
        amountId={amountId}
        feeId={feeId}
        formFields={formFields}
        globalAcquisitionCostId={globalAcquisitionCostId}
        globalPortfolioValueBeforeDisposalId={
          globalPortfolioValueBeforeDisposalId
        }
        notesId={notesId}
        pending={pending}
        productTypeId={productTypeId}
        quantityId={quantityId}
        state={state}
        taxLotKind={taxLot.kind}
      />

      <TaxHistorySubmitButton icon="save" pending={pending}>
        Enregistrer
      </TaxHistorySubmitButton>
    </form>
  );
}

function EditTaxHistoryFormFields({
  amountId,
  feeId,
  formFields,
  globalAcquisitionCostId,
  globalPortfolioValueBeforeDisposalId,
  notesId,
  pending,
  productTypeId,
  quantityId,
  state,
  taxLotKind,
}: {
  amountId: string;
  feeId: string;
  formFields: TaxHistoryFormFields;
  globalAcquisitionCostId: string;
  globalPortfolioValueBeforeDisposalId: string;
  notesId: string;
  pending: boolean;
  productTypeId: string;
  quantityId: string;
  state: PortfolioTaxHistoryFormState;
  taxLotKind: PortfolioTaxLotKind;
}) {
  return (
    <>
      <AvailabilityDateField
        dateError={state.dateError}
        disabled={pending}
        kind={taxLotKind}
        onValueChange={formFields.setters.setAvailableAt}
        value={formFields.values.availableAt}
      />

      <AmountField
        disabled={pending}
        error={state.amountError}
        help={getTaxLotKindHelp(taxLotKind)}
        id={amountId}
        label={getAmountLabel(taxLotKind)}
        onValueChange={formFields.setters.setAmount}
        value={formFields.values.amount}
      />

      <ProductTypeField
        disabled={pending}
        id={productTypeId}
        kind={taxLotKind}
        onValueChange={formFields.setters.setProductType}
        value={formFields.values.productType}
      />

      <FeeAmountField
        disabled={pending}
        id={feeId}
        kind={taxLotKind}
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
        kind={taxLotKind}
        onGlobalAcquisitionCostChange={
          formFields.setters.setGlobalAcquisitionCostAmount
        }
        onGlobalPortfolioValueBeforeDisposalChange={
          formFields.setters.setGlobalPortfolioValueBeforeDisposalAmount
        }
      />

      {requiresQuantity(taxLotKind) ? (
        <QuantityField
          disabled={pending}
          error={state.quantityError}
          id={quantityId}
          onValueChange={formFields.setters.setQuantity}
          value={formFields.values.quantity}
        />
      ) : null}

      <TaxHistoryNotesField
        disabled={pending}
        id={notesId}
        onValueChange={formFields.setters.setNotes}
        value={formFields.values.notes}
      />
    </>
  );
}
