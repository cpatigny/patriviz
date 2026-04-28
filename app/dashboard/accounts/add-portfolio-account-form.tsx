'use client';

import { useActionState, useEffect, useRef, useState } from 'react';

import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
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
import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_ACCOUNT_KIND_LABELS,
} from '@/lib/constants/portfolio';
import {
  MAX_PORTFOLIO_ACCOUNT_INSTITUTION_LENGTH,
  MAX_PORTFOLIO_ACCOUNT_NAME_LENGTH,
} from '@/lib/validation/portfolio';

import {
  createPortfolioAccountAction,
  type PortfolioAccountFormState,
} from './actions';

const INITIAL_PORTFOLIO_ACCOUNT_FORM_STATE: PortfolioAccountFormState = {
  focusField: null,
  message: null,
  nameError: null,
  status: 'idle',
};

const portfolioAccountKindOptions = [
  PORTFOLIO_ACCOUNT_KINDS.pea,
  PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
  PORTFOLIO_ACCOUNT_KINDS.brokerage,
  PORTFOLIO_ACCOUNT_KINDS.crypto,
] as const;

export type PortfolioAccountFormValues = {
  accountId?: string;
  institution: string;
  kind: string;
  name: string;
};

type PortfolioAccountFormProps = {
  action?: (
    state: PortfolioAccountFormState,
    formData: FormData,
  ) => Promise<PortfolioAccountFormState>;
  initialValues?: Partial<PortfolioAccountFormValues>;
  onCancel?: () => void;
  onSuccess?: () => void;
  pendingLabel?: string;
  submitLabel?: string;
  successMode?: 'close' | 'reset';
};

/**
 * Shared portfolio-account form used for both creation and edition.
 */
export function AddPortfolioAccountForm({
  action = createPortfolioAccountAction,
  initialValues,
  onCancel,
  onSuccess,
  pendingLabel = 'Ajout...',
  submitLabel = 'Ajouter',
  successMode = 'reset',
}: PortfolioAccountFormProps) {
  const nameInputRef = useRef<HTMLInputElement>(null);
  const lastHandledSuccessMessageRef = useRef<string | null>(null);
  const [name, setName] = useState(initialValues?.name ?? '');
  const [kind, setKind] = useState<string>(
    initialValues?.kind ?? PORTFOLIO_ACCOUNT_KINDS.pea,
  );
  const [institution, setInstitution] = useState(
    initialValues?.institution ?? '',
  );
  const [state, formAction, pending] = useActionState(
    action,
    INITIAL_PORTFOLIO_ACCOUNT_FORM_STATE,
  );
  const resetFields = getPortfolioAccountResetFields(successMode, {
    setInstitution,
    setKind,
    setName,
  });

  useEffect(() => {
    handlePortfolioAccountFormStateChange({
      focusField: state.focusField,
      message: state.message,
      nameInputRef,
      onSuccess,
      resetFields,
      status: state.status,
      successMessageRef: lastHandledSuccessMessageRef,
    });
  }, [onSuccess, resetFields, state.focusField, state.message, state.status]);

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
      name={name}
      nameAlertId={nameAlertId}
      nameDescribedBy={nameDescribedBy}
      nameHelpId={nameHelpId}
      nameInputRef={nameInputRef}
      pending={pending}
      pendingLabel={pendingLabel}
      onCancel={onCancel}
      setInstitution={setInstitution}
      setKind={setKind}
      setName={setName}
      state={state}
      submitLabel={submitLabel}
      accountId={initialValues?.accountId}
    />
  );
}

type PortfolioAccountFormViewProps = {
  accountId?: string | undefined;
  formAction: (formData: FormData) => void;
  institution: string;
  kind: string;
  name: string;
  nameAlertId: string;
  nameDescribedBy: string;
  nameHelpId: string;
  nameInputRef: React.RefObject<HTMLInputElement | null>;
  pending: boolean;
  pendingLabel: string;
  onCancel?: (() => void) | undefined;
  setInstitution: React.Dispatch<React.SetStateAction<string>>;
  setKind: React.Dispatch<React.SetStateAction<string>>;
  setName: React.Dispatch<React.SetStateAction<string>>;
  state: PortfolioAccountFormState;
  submitLabel: string;
};

function handlePortfolioAccountFormStateChange(input: {
  focusField: PortfolioAccountFormState['focusField'];
  message: string | null;
  nameInputRef: React.RefObject<HTMLInputElement | null>;
  onSuccess?: (() => void) | undefined;
  resetFields: (() => void) | null;
  status: PortfolioAccountFormState['status'];
  successMessageRef: React.MutableRefObject<string | null>;
}) {
  if (input.status === 'success' && input.message) {
    if (input.successMessageRef.current === input.message) {
      return;
    }

    input.successMessageRef.current = input.message;

    if (input.resetFields) {
      queueMicrotask(input.resetFields);
    }

    input.nameInputRef.current?.focus();
    toast.success(input.message);
    input.onSuccess?.();
    return;
  }

  if (input.status !== 'success') {
    input.successMessageRef.current = null;
  }

  if (input.focusField === 'name') {
    input.nameInputRef.current?.focus();
  }
}

function getPortfolioAccountResetFields(
  successMode: 'close' | 'reset',
  setters: {
    setInstitution: React.Dispatch<React.SetStateAction<string>>;
    setKind: React.Dispatch<React.SetStateAction<string>>;
    setName: React.Dispatch<React.SetStateAction<string>>;
  },
) {
  if (successMode !== 'reset') {
    return null;
  }

  return () => {
    setters.setName('');
    setters.setKind(PORTFOLIO_ACCOUNT_KINDS.pea);
    setters.setInstitution('');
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
  formAction,
  institution,
  kind,
  name,
  nameAlertId,
  nameDescribedBy,
  nameHelpId,
  nameInputRef,
  pending,
  pendingLabel,
  onCancel,
  setInstitution,
  setKind,
  setName,
  state,
  submitLabel,
}: PortfolioAccountFormViewProps) {
  return (
    <form action={formAction} className="space-y-4">
      {accountId ? (
        <input type="hidden" name="accountId" value={accountId} />
      ) : null}

      {state.status === 'error' && state.message ? (
        <StatusAlert
          id={nameAlertId}
          className="rounded-xl !px-4 !py-4"
          variant="error"
          description={state.message}
        />
      ) : null}

      <div className="space-y-2">
        <FormFieldLabel htmlFor="portfolio-account-name" required>
          Nom du compte
        </FormFieldLabel>
        <Input
          ref={nameInputRef}
          id="portfolio-account-name"
          name="name"
          placeholder="PEA principal"
          maxLength={MAX_PORTFOLIO_ACCOUNT_NAME_LENGTH}
          required
          value={name}
          onChange={(event) => setName(event.target.value)}
          aria-describedby={nameDescribedBy}
          aria-invalid={state.nameError ? 'true' : undefined}
          disabled={pending}
        />
        <p id={nameHelpId} className="text-sm leading-6 text-muted-foreground">
          Donnez un nom lisible pour distinguer ce compte dans votre patrimoine.
        </p>
      </div>

      <div className="space-y-2">
        <FormFieldLabel required>Type de compte</FormFieldLabel>
        <input type="hidden" name="kind" value={kind} />
        <Select
          value={kind}
          onValueChange={(value) =>
            setKind(value ?? PORTFOLIO_ACCOUNT_KINDS.pea)
          }
        >
          <SelectTrigger
            className="w-full border-border bg-muted px-3.5 text-white hover:bg-app-fill-hover"
            size="lg"
            disabled={pending}
          >
            <SelectValue placeholder="Sélectionnez un type">
              {PORTFOLIO_ACCOUNT_KIND_LABELS[
                kind as keyof typeof PORTFOLIO_ACCOUNT_KIND_LABELS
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
      </div>

      <div className="space-y-2">
        <FormFieldLabel htmlFor="portfolio-account-institution" optional>
          Établissement
        </FormFieldLabel>
        <Input
          id="portfolio-account-institution"
          name="institution"
          placeholder="Boursobank, Spirica, Ledger..."
          maxLength={MAX_PORTFOLIO_ACCOUNT_INSTITUTION_LENGTH}
          value={institution}
          onChange={(event) => setInstitution(event.target.value)}
          disabled={pending}
        />
        <p className="text-sm leading-6 text-muted-foreground">
          Optionnel pour mémoriser la banque, l’assureur ou la plateforme.
        </p>
      </div>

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
          className="h-11 rounded-xl bg-white text-zinc-950 hover:bg-[#e3e7ec] focus-visible:ring-white/20"
        >
          {pending ? (
            <>
              <LoadingSpinner className="text-zinc-700" />
              <span>{pendingLabel}</span>
            </>
          ) : (
            submitLabel
          )}
        </Button>
      </div>
    </form>
  );
}
