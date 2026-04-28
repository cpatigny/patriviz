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
  type CreatePortfolioAccountState,
} from './actions';

const INITIAL_CREATE_PORTFOLIO_ACCOUNT_STATE: CreatePortfolioAccountState = {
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

/**
 * Client form for creating a portfolio account for the current profile.
 */
export function AddPortfolioAccountForm({
  onSuccess,
}: {
  onSuccess?: () => void;
}) {
  const nameInputRef = useRef<HTMLInputElement>(null);
  const lastHandledSuccessMessageRef = useRef<string | null>(null);
  const [name, setName] = useState('');
  const [kind, setKind] = useState<string>(PORTFOLIO_ACCOUNT_KINDS.pea);
  const [institution, setInstitution] = useState('');
  const [state, formAction, pending] = useActionState(
    createPortfolioAccountAction,
    INITIAL_CREATE_PORTFOLIO_ACCOUNT_STATE,
  );

  useEffect(() => {
    if (state.status === 'success' && state.message) {
      if (lastHandledSuccessMessageRef.current === state.message) {
        return;
      }

      lastHandledSuccessMessageRef.current = state.message;
      queueMicrotask(() => {
        setName('');
        setKind(PORTFOLIO_ACCOUNT_KINDS.pea);
        setInstitution('');
      });
      nameInputRef.current?.focus();
      toast.success(state.message);
      onSuccess?.();
      return;
    }

    if (state.status !== 'success') {
      lastHandledSuccessMessageRef.current = null;
    }

    if (state.focusField === 'name') {
      nameInputRef.current?.focus();
    }
  }, [onSuccess, state.focusField, state.message, state.status]);

  const nameHelpId = 'portfolio-account-name-help';
  const nameAlertId = 'portfolio-account-form-alert';
  const nameDescribedBy =
    state.status === 'error' && state.message
      ? `${nameHelpId} ${nameAlertId}`
      : nameHelpId;

  return (
    <form action={formAction} className="space-y-4">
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

      <Button
        type="submit"
        size="lg"
        disabled={pending}
        className="h-11 w-full rounded-xl bg-white text-zinc-950 hover:bg-[#e3e7ec] focus-visible:ring-white/20"
      >
        {pending ? (
          <>
            <LoadingSpinner className="text-zinc-700" />
            <span>Ajout en cours...</span>
          </>
        ) : (
          'Ajouter le compte'
        )}
      </Button>
    </form>
  );
}
