'use client';

import {
  useActionState,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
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
import { StatusAlert } from '@/components/ui/status-alert';
import { BILLING_PLANS, type BillingPlan } from '@/lib/billing/billing-plans';
import { isBillingQuotaErrorMessage } from '@/lib/billing/billing-quota-messages';
import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_ACCOUNT_KIND_LABELS,
} from '@/lib/constants/portfolio';
import {
  MAX_PORTFOLIO_ACCOUNT_INSTITUTION_LENGTH,
  MAX_PORTFOLIO_ACCOUNT_NAME_LENGTH,
} from '@/lib/validation/portfolio';
import { useActionStateFeedback } from '@/lib/hooks/use-action-state-feedback';

import {
  PortfolioDateField,
  getTodayDateInputValue,
} from './[accountId]/_components/portfolio-date-field';
import type { PortfolioAccountFormState } from './actions';
import { BillingQuotaUpgradeDialogContent } from './billing-quota-upgrade-dialog-content';
import { useBillingQuotaDialogState } from './use-billing-quota-dialog-state';

const INITIAL_PORTFOLIO_ACCOUNT_FORM_STATE: PortfolioAccountFormState = {
  accountId: null,
  focusField: null,
  message: null,
  nameError: null,
  openedAtError: null,
  status: 'idle',
};

const portfolioAccountKindOptions = [
  PORTFOLIO_ACCOUNT_KINDS.pea,
  PORTFOLIO_ACCOUNT_KINDS.peaPme,
  PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
  PORTFOLIO_ACCOUNT_KINDS.brokerage,
  PORTFOLIO_ACCOUNT_KINDS.per,
  PORTFOLIO_ACCOUNT_KINDS.pee,
  PORTFOLIO_ACCOUNT_KINDS.perco,
  PORTFOLIO_ACCOUNT_KINDS.livretA,
  PORTFOLIO_ACCOUNT_KINDS.ldds,
  PORTFOLIO_ACCOUNT_KINDS.lep,
  PORTFOLIO_ACCOUNT_KINDS.pel,
  PORTFOLIO_ACCOUNT_KINDS.cel,
  PORTFOLIO_ACCOUNT_KINDS.termDeposit,
  PORTFOLIO_ACCOUNT_KINDS.bankSavingsOther,
  PORTFOLIO_ACCOUNT_KINDS.crypto,
] as const;

export type PortfolioAccountFormValues = {
  accountId?: string;
  kindLocked?: boolean;
  institution: string;
  kind: string;
  name: string;
  openedAt: string;
};

type PortfolioAccountFormProps = {
  action: (
    state: PortfolioAccountFormState,
    formData: FormData,
  ) => Promise<PortfolioAccountFormState>;
  currentPlan?: BillingPlan;
  initialValues?: Partial<PortfolioAccountFormValues>;
  onCancel?: () => void;
  onSuccess?: (state: PortfolioAccountFormState) => void;
  pendingLabel?: string;
  submitLabel?: string;
  successMode?: 'close' | 'reset';
};

/**
 * Shared portfolio-account form used for both creation and edition.
 */
export function AddPortfolioAccountForm({
  action,
  currentPlan = BILLING_PLANS.free,
  initialValues,
  onCancel,
  onSuccess,
  pendingLabel = 'Ajout…',
  submitLabel = 'Ajouter',
  successMode = 'reset',
}: PortfolioAccountFormProps) {
  const normalizedInitialValues =
    getPortfolioAccountInitialValues(initialValues);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const openedAtButtonRef = useRef<HTMLButtonElement>(null);
  const [name, setName] = useState(normalizedInitialValues.name);
  const [kind, setKind] = useState<string>(normalizedInitialValues.kind);
  const [institution, setInstitution] = useState(
    normalizedInitialValues.institution,
  );
  const [openedAt, setOpenedAt] = useState(normalizedInitialValues.openedAt);
  const [todayDateInputValue] = useState(() => getTodayDateInputValue());
  const resetFields = getPortfolioAccountResetFields(successMode, {
    setInstitution,
    setKind,
    setName,
    setOpenedAt,
  });
  const handleFormAction = useCallback(
    async (
      previousState: PortfolioAccountFormState,
      formData: FormData,
    ): Promise<PortfolioAccountFormState> => {
      const nextState = await action(previousState, formData);

      if (nextState.status === 'success' && nextState.message) {
        if (resetFields) {
          queueMicrotask(resetFields);
        }

        nameInputRef.current?.focus();
        onSuccess?.(nextState);
      }

      return nextState;
    },
    [action, onSuccess, resetFields],
  );
  const [state, formAction, pending] = useActionState(
    handleFormAction,
    INITIAL_PORTFOLIO_ACCOUNT_FORM_STATE,
  );
  const quotaDialog = useBillingQuotaDialogState(state);

  useActionStateFeedback(state);

  useEffect(() => {
    if (state.status === 'success' || state.focusField !== 'name') {
      return;
    }

    nameInputRef.current?.focus();
  }, [state.focusField, state.status]);

  useEffect(() => {
    if (state.status === 'success' || state.focusField !== 'openedAt') {
      return;
    }

    openedAtButtonRef.current?.focus();
  }, [state.focusField, state.status]);

  const nameHelpId = 'portfolio-account-name-help';
  const nameAlertId = 'portfolio-account-form-alert';
  const nameDescribedBy = getPortfolioAccountNameDescribedBy(
    nameHelpId,
    nameAlertId,
    state,
  );

  return (
    <PortfolioAccountFormView
      formAction={formAction}
      institution={institution}
      kind={kind}
      kindLocked={normalizedInitialValues.kindLocked}
      name={name}
      nameAlertId={nameAlertId}
      nameDescribedBy={nameDescribedBy}
      nameHelpId={nameHelpId}
      nameInputRef={nameInputRef}
      openedAt={openedAt}
      openedAtButtonRef={openedAtButtonRef}
      openedAtMax={todayDateInputValue}
      pending={pending}
      pendingLabel={pendingLabel}
      onCancel={onCancel}
      setInstitution={setInstitution}
      setKind={setKind}
      setName={setName}
      setOpenedAt={setOpenedAt}
      state={state}
      submitLabel={submitLabel}
      accountId={normalizedInitialValues.accountId}
      currentPlan={currentPlan}
      upgradeDialogOpen={quotaDialog.open}
      setUpgradeDialogOpen={quotaDialog.onOpenChange}
      resetUpgradeDialogDismissal={quotaDialog.resetDismissal}
    />
  );
}

type PortfolioAccountFormViewProps = {
  accountId?: string | undefined;
  currentPlan: BillingPlan;
  formAction: (formData: FormData) => void;
  institution: string;
  kind: string;
  kindLocked: boolean;
  name: string;
  nameAlertId: string;
  nameDescribedBy: string;
  nameHelpId: string;
  nameInputRef: React.RefObject<HTMLInputElement | null>;
  openedAt: string;
  openedAtButtonRef: React.RefObject<HTMLButtonElement | null>;
  openedAtMax: string;
  pending: boolean;
  pendingLabel: string;
  onCancel?: (() => void) | undefined;
  setInstitution: React.Dispatch<React.SetStateAction<string>>;
  setKind: React.Dispatch<React.SetStateAction<string>>;
  setName: React.Dispatch<React.SetStateAction<string>>;
  setOpenedAt: React.Dispatch<React.SetStateAction<string>>;
  state: PortfolioAccountFormState;
  submitLabel: string;
  upgradeDialogOpen: boolean;
  setUpgradeDialogOpen: (open: boolean) => void;
  resetUpgradeDialogDismissal: () => void;
};

function getPortfolioAccountResetFields(
  successMode: 'close' | 'reset',
  setters: {
    setInstitution: React.Dispatch<React.SetStateAction<string>>;
    setKind: React.Dispatch<React.SetStateAction<string>>;
    setName: React.Dispatch<React.SetStateAction<string>>;
    setOpenedAt: React.Dispatch<React.SetStateAction<string>>;
  },
) {
  if (successMode !== 'reset') {
    return null;
  }

  return () => {
    setters.setName('');
    setters.setKind(PORTFOLIO_ACCOUNT_KINDS.pea);
    setters.setInstitution('');
    setters.setOpenedAt('');
  };
}

function getPortfolioAccountInitialValues(
  initialValues: Partial<PortfolioAccountFormValues> | undefined,
): {
  accountId: string | undefined;
  institution: string;
  kind: string;
  kindLocked: boolean;
  name: string;
  openedAt: string;
} {
  return {
    accountId: initialValues?.accountId,
    institution: initialValues?.institution ?? '',
    kind: initialValues?.kind ?? PORTFOLIO_ACCOUNT_KINDS.pea,
    kindLocked: initialValues?.kindLocked === true,
    name: initialValues?.name ?? '',
    openedAt: initialValues?.openedAt ?? '',
  };
}

function getPortfolioAccountNameDescribedBy(
  helpId: string,
  alertId: string,
  state: PortfolioAccountFormState,
) {
  return state.status === 'error' && state.message
    ? `${helpId} ${alertId}`
    : helpId;
}

function PortfolioAccountFormView({
  accountId,
  currentPlan,
  formAction,
  institution,
  kind,
  kindLocked,
  name,
  nameAlertId,
  nameDescribedBy,
  nameHelpId,
  nameInputRef,
  openedAt,
  openedAtButtonRef,
  openedAtMax,
  pending,
  pendingLabel,
  onCancel,
  setInstitution,
  setKind,
  setName,
  setOpenedAt,
  state,
  submitLabel,
  upgradeDialogOpen,
  setUpgradeDialogOpen,
  resetUpgradeDialogDismissal,
}: PortfolioAccountFormViewProps) {
  return (
    <>
      <form
        action={formAction}
        className="space-y-4"
        onSubmit={resetUpgradeDialogDismissal}
      >
        {accountId ? (
          <input type="hidden" name="accountId" value={accountId} />
        ) : null}

        <PortfolioAccountFormErrorAlert alertId={nameAlertId} state={state} />

        <PortfolioAccountNameField
          describedBy={nameDescribedBy}
          disabled={pending}
          helpId={nameHelpId}
          inputRef={nameInputRef}
          invalid={Boolean(state.nameError)}
          kind={kind}
          value={name}
          onValueChange={setName}
        />

        <PortfolioAccountKindField
          disabled={pending}
          kindLocked={kindLocked}
          value={kind}
          onValueChange={setKind}
        />

        <PortfolioAccountOpeningDateField
          buttonRef={openedAtButtonRef}
          disabled={pending}
          invalid={Boolean(state.openedAtError)}
          max={openedAtMax}
          value={openedAt}
          onValueChange={setOpenedAt}
        />

        <PortfolioAccountInstitutionField
          disabled={pending}
          value={institution}
          onValueChange={setInstitution}
        />

        <PortfolioAccountFormActions
          onCancel={onCancel}
          pending={pending}
          pendingLabel={pendingLabel}
          submitLabel={submitLabel}
        />
      </form>

      <Dialog open={upgradeDialogOpen} onOpenChange={setUpgradeDialogOpen}>
        <DialogContent>
          <BillingQuotaUpgradeDialogContent
            currentPlan={currentPlan}
            reason="portfolioAccounts"
          />
        </DialogContent>
      </Dialog>
    </>
  );
}

function PortfolioAccountFormErrorAlert({
  alertId,
  state,
}: {
  alertId: string;
  state: PortfolioAccountFormState;
}) {
  if (state.status !== 'error' || !state.message) {
    return null;
  }

  if (isBillingQuotaErrorMessage(state.message)) {
    return null;
  }

  return (
    <StatusAlert
      id={alertId}
      className="rounded-xl !px-4 !py-4"
      variant="error"
      description={state.message}
    />
  );
}

function PortfolioAccountNameField({
  describedBy,
  disabled,
  helpId,
  inputRef,
  invalid,
  kind,
  value,
  onValueChange,
}: {
  describedBy: string;
  disabled: boolean;
  helpId: string;
  inputRef: React.RefObject<HTMLInputElement | null>;
  invalid: boolean;
  kind: string;
  value: string;
  onValueChange: (value: string) => void;
}) {
  return (
    <div className="space-y-2">
      <FormFieldLabel htmlFor="portfolio-account-name" required>
        Nom du compte
      </FormFieldLabel>
      <Input
        ref={inputRef}
        id="portfolio-account-name"
        name="name"
        autoFocus
        placeholder={getPortfolioAccountNamePlaceholder(kind)}
        maxLength={MAX_PORTFOLIO_ACCOUNT_NAME_LENGTH}
        required
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        aria-describedby={describedBy}
        aria-invalid={invalid ? 'true' : undefined}
        disabled={disabled}
      />
      <p id={helpId} className="text-sm leading-6 text-muted-foreground">
        Donnez un nom lisible pour distinguer ce compte dans votre patrimoine.
      </p>
    </div>
  );
}

function getPortfolioAccountNamePlaceholder(kind: string) {
  const placeholders: Record<string, string> = {
    [PORTFOLIO_ACCOUNT_KINDS.pea]: 'PEA',
    [PORTFOLIO_ACCOUNT_KINDS.peaPme]: 'PEA-PME',
    [PORTFOLIO_ACCOUNT_KINDS.lifeInsurance]: 'Assurance-vie',
    [PORTFOLIO_ACCOUNT_KINDS.brokerage]: 'Compte-titres',
    [PORTFOLIO_ACCOUNT_KINDS.per]: 'PER',
    [PORTFOLIO_ACCOUNT_KINDS.pee]: 'PEE',
    [PORTFOLIO_ACCOUNT_KINDS.perco]: 'PERCO',
    [PORTFOLIO_ACCOUNT_KINDS.livretA]: 'Livret A',
    [PORTFOLIO_ACCOUNT_KINDS.ldds]: 'LDDS',
    [PORTFOLIO_ACCOUNT_KINDS.lep]: 'LEP',
    [PORTFOLIO_ACCOUNT_KINDS.pel]: 'PEL',
    [PORTFOLIO_ACCOUNT_KINDS.cel]: 'CEL',
    [PORTFOLIO_ACCOUNT_KINDS.termDeposit]: 'Compte à terme',
    [PORTFOLIO_ACCOUNT_KINDS.bankSavingsOther]: 'Épargne bancaire',
    [PORTFOLIO_ACCOUNT_KINDS.crypto]: 'Portefeuille crypto',
  };

  return placeholders[kind] ?? 'Compte patrimonial';
}

function PortfolioAccountKindField({
  disabled,
  kindLocked,
  value,
  onValueChange,
}: {
  disabled: boolean;
  kindLocked: boolean;
  value: string;
  onValueChange: (value: string) => void;
}) {
  return (
    <div className="space-y-2">
      <FormFieldLabel required>Type de compte</FormFieldLabel>
      <input type="hidden" name="kind" value={value} />
      <Select
        value={value}
        onValueChange={(nextValue) =>
          onValueChange(nextValue ?? PORTFOLIO_ACCOUNT_KINDS.pea)
        }
      >
        <SelectTrigger
          aria-label="Type de compte"
          className="w-full border-border bg-muted px-3.5 text-white hover:bg-app-fill-hover"
          size="lg"
          disabled={disabled || kindLocked}
        >
          <SelectValue placeholder="Sélectionnez un type">
            {PORTFOLIO_ACCOUNT_KIND_LABELS[
              value as keyof typeof PORTFOLIO_ACCOUNT_KIND_LABELS
            ] ?? 'Sélectionnez un type'}
          </SelectValue>
        </SelectTrigger>
        <SelectContent className="rounded-xl border-border bg-card text-white">
          {portfolioAccountKindOptions.map((option) => (
            <SelectItem key={option} value={option} size="lg">
              {PORTFOLIO_ACCOUNT_KIND_LABELS[option]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <p className="text-sm leading-6 text-muted-foreground">
        {kindLocked
          ? 'Type verrouillé après ajout de supports, opérations ou valorisations.'
          : 'Choisissez l’enveloppe qui correspond au fonctionnement réel de ce compte.'}
      </p>
    </div>
  );
}

function PortfolioAccountOpeningDateField({
  buttonRef,
  disabled,
  invalid,
  max,
  value,
  onValueChange,
}: {
  buttonRef: React.RefObject<HTMLButtonElement | null>;
  disabled: boolean;
  invalid: boolean;
  max: string;
  value: string;
  onValueChange: (value: string) => void;
}) {
  return (
    <div className="space-y-2">
      <PortfolioDateField
        ariaLabel="Date d'ouverture"
        buttonRef={buttonRef}
        disabled={disabled}
        hiddenInputName="openedAt"
        invalid={invalid}
        max={max}
        label="Date d'ouverture"
        placeholder="Sélectionnez une date"
        startYearOffset={80}
        value={value}
        onChange={onValueChange}
      />
      <p className="text-sm leading-6 text-muted-foreground">
        Utile pour les règles fiscales propres au PEA, à l’assurance-vie et aux
        enveloppes soumises à une durée de détention.
      </p>
    </div>
  );
}

function PortfolioAccountInstitutionField({
  disabled,
  value,
  onValueChange,
}: {
  disabled: boolean;
  value: string;
  onValueChange: (value: string) => void;
}) {
  return (
    <div className="space-y-2">
      <FormFieldLabel htmlFor="portfolio-account-institution" optional>
        Établissement
      </FormFieldLabel>
      <Input
        id="portfolio-account-institution"
        name="institution"
        placeholder="Boursobank, Spirica, Ledger..."
        maxLength={MAX_PORTFOLIO_ACCOUNT_INSTITUTION_LENGTH}
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        disabled={disabled}
      />
      <p className="text-sm leading-6 text-muted-foreground">
        Optionnel pour mémoriser la banque, l’assureur ou la plateforme.
      </p>
    </div>
  );
}

function PortfolioAccountFormActions({
  onCancel,
  pending,
  pendingLabel,
  submitLabel,
}: {
  onCancel?: (() => void) | undefined;
  pending: boolean;
  pendingLabel: string;
  submitLabel: string;
}) {
  return (
    <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
      {onCancel ? (
        <Button
          type="button"
          variant="outline"
          size="lg"
          className="h-11 rounded-xl border-border bg-transparent px-4 text-zinc-200 hover:border-app-border-hover hover:bg-muted hover:text-white"
          onClick={onCancel}
          disabled={pending}
        >
          Annuler
        </Button>
      ) : null}

      <Button
        type="submit"
        size="lg"
        disabled={pending}
        className="h-11 rounded-xl border-[var(--app-action-primary-border)] bg-[var(--app-action-primary-surface)] text-[var(--app-action-primary-text)] hover:bg-app-action-primary-hover hover:text-[var(--app-action-primary-text)] focus-visible:ring-[var(--app-action-primary-ring)]"
      >
        {pending ? (
          <>
            <LoadingSpinner className="text-current" />
            <span>{pendingLabel}</span>
          </>
        ) : (
          submitLabel
        )}
      </Button>
    </div>
  );
}
