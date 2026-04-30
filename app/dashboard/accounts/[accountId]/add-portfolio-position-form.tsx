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
  PORTFOLIO_POSITION_ASSET_TYPES,
  PORTFOLIO_POSITION_ASSET_TYPE_LABELS,
} from '@/lib/constants/portfolio';
import {
  MAX_PORTFOLIO_POSITION_LABEL_LENGTH,
  MAX_PORTFOLIO_POSITION_SYMBOL_LENGTH,
  PORTFOLIO_POSITION_ISIN_LENGTH,
} from '@/lib/validation/portfolio';

import {
  createPortfolioPositionAction,
  type PortfolioPositionFormState,
} from './actions';

const INITIAL_PORTFOLIO_POSITION_FORM_STATE: PortfolioPositionFormState = {
  focusField: null,
  labelError: null,
  message: null,
  status: 'idle',
};

const DEFAULT_PORTFOLIO_POSITION_ASSET_TYPE =
  PORTFOLIO_POSITION_ASSET_TYPES.etf;

const portfolioPositionTypeOptions = [
  PORTFOLIO_POSITION_ASSET_TYPES.etf,
  PORTFOLIO_POSITION_ASSET_TYPES.stock,
  PORTFOLIO_POSITION_ASSET_TYPES.fund,
  PORTFOLIO_POSITION_ASSET_TYPES.bond,
  PORTFOLIO_POSITION_ASSET_TYPES.crypto,
  PORTFOLIO_POSITION_ASSET_TYPES.cash,
  PORTFOLIO_POSITION_ASSET_TYPES.other,
] as const;

export type PortfolioPositionFormValues = {
  accountId: string;
  assetType: string;
  isin: string;
  label: string;
  positionId?: string;
  symbol: string;
};

function focusField(
  target: PortfolioPositionFormState['focusField'],
  refs: {
    isin: React.RefObject<HTMLInputElement | null>;
    label: React.RefObject<HTMLInputElement | null>;
  },
) {
  switch (target) {
    case 'label':
      refs.label.current?.focus();
      return;
    case 'isin':
      refs.isin.current?.focus();
      return;
    case null:
      return;
    default:
      return;
  }
}

type PortfolioPositionFormProps = {
  action?: (
    state: PortfolioPositionFormState,
    formData: FormData,
  ) => Promise<PortfolioPositionFormState>;
  initialValues: PortfolioPositionFormValues;
  onCancel?: () => void;
  onSuccess?: () => void;
  pendingLabel?: string;
  submitLabel?: string;
  successMode?: 'close' | 'reset';
};

/**
 * Shared portfolio-position form used for both creation and edition.
 */
export function AddPortfolioPositionForm({
  action = createPortfolioPositionAction,
  initialValues,
  onCancel,
  onSuccess,
  pendingLabel = 'Ajout...',
  submitLabel = 'Ajouter',
  successMode = 'reset',
}: PortfolioPositionFormProps) {
  const labelInputRef = useRef<HTMLInputElement>(null);
  const isinInputRef = useRef<HTMLInputElement>(null);
  const lastHandledSuccessMessageRef = useRef<string | null>(null);
  const [label, setLabel] = useState(initialValues.label);
  const [assetType, setAssetType] = useState<string>(initialValues.assetType);
  const [symbol, setSymbol] = useState(initialValues.symbol);
  const [isin, setIsin] = useState(initialValues.isin);
  const [state, formAction, pending] = useActionState(
    action,
    INITIAL_PORTFOLIO_POSITION_FORM_STATE,
  );

  useEffect(() => {
    if (state.status === 'success' && state.message) {
      if (lastHandledSuccessMessageRef.current === state.message) {
        return;
      }

      lastHandledSuccessMessageRef.current = state.message;

      if (successMode === 'reset') {
        queueMicrotask(() => {
          setLabel('');
          setAssetType(DEFAULT_PORTFOLIO_POSITION_ASSET_TYPE);
          setSymbol('');
          setIsin('');
        });
      }

      labelInputRef.current?.focus();
      toast.success(state.message);
      onSuccess?.();
      return;
    }

    if (state.status !== 'success') {
      lastHandledSuccessMessageRef.current = null;
    }

    focusField(state.focusField, {
      isin: isinInputRef,
      label: labelInputRef,
    });
  }, [onSuccess, state.focusField, state.message, state.status, successMode]);

  const alertId = 'portfolio-position-form-alert';

  return (
    <PortfolioPositionFormView
      accountId={initialValues.accountId}
      alertId={alertId}
      assetType={assetType}
      formAction={formAction}
      isin={isin}
      isinInputRef={isinInputRef}
      label={label}
      labelInputRef={labelInputRef}
      pending={pending}
      pendingLabel={pendingLabel}
      onCancel={onCancel}
      positionId={initialValues.positionId}
      setAssetType={setAssetType}
      setIsin={setIsin}
      setLabel={setLabel}
      setSymbol={setSymbol}
      state={state}
      submitLabel={submitLabel}
      symbol={symbol}
    />
  );
}

type PortfolioPositionFormViewProps = {
  accountId: string;
  alertId: string;
  assetType: string;
  formAction: (formData: FormData) => void;
  isin: string;
  isinInputRef: React.RefObject<HTMLInputElement | null>;
  label: string;
  labelInputRef: React.RefObject<HTMLInputElement | null>;
  pending: boolean;
  pendingLabel: string;
  onCancel?: (() => void) | undefined;
  positionId?: string | undefined;
  setAssetType: React.Dispatch<React.SetStateAction<string>>;
  setIsin: React.Dispatch<React.SetStateAction<string>>;
  setLabel: React.Dispatch<React.SetStateAction<string>>;
  setSymbol: React.Dispatch<React.SetStateAction<string>>;
  state: PortfolioPositionFormState;
  submitLabel: string;
  symbol: string;
};

function PortfolioPositionFormView({
  accountId,
  alertId,
  assetType,
  formAction,
  isin,
  isinInputRef,
  label,
  labelInputRef,
  pending,
  pendingLabel,
  onCancel,
  positionId,
  setAssetType,
  setIsin,
  setLabel,
  setSymbol,
  state,
  submitLabel,
  symbol,
}: PortfolioPositionFormViewProps) {
  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="accountId" value={accountId} />
      {positionId ? (
        <input type="hidden" name="positionId" value={positionId} />
      ) : null}

      {state.status === 'error' && state.message ? (
        <StatusAlert
          id={alertId}
          className="rounded-xl !px-4 !py-4"
          variant="error"
          description={state.message}
        />
      ) : null}

      <div className="space-y-2">
        <FormFieldLabel htmlFor="portfolio-position-label" required>
          Nom de la position
        </FormFieldLabel>
        <Input
          ref={labelInputRef}
          id="portfolio-position-label"
          name="label"
          placeholder="Amundi MSCI World"
          maxLength={MAX_PORTFOLIO_POSITION_LABEL_LENGTH}
          required
          value={label}
          onChange={(event) => setLabel(event.target.value)}
          aria-describedby={state.message ? alertId : undefined}
          aria-invalid={state.labelError ? 'true' : undefined}
          disabled={pending}
        />
      </div>

      <div className="space-y-2">
        <FormFieldLabel required>Type de position</FormFieldLabel>
        <input type="hidden" name="assetType" value={assetType} />
        <Select
          value={assetType}
          onValueChange={(value) =>
            setAssetType(value ?? DEFAULT_PORTFOLIO_POSITION_ASSET_TYPE)
          }
        >
          <SelectTrigger
            className="w-full border-border bg-muted px-3.5 text-white hover:bg-app-fill-hover"
            size="lg"
            disabled={pending}
          >
            <SelectValue placeholder="Sélectionnez un type">
              {PORTFOLIO_POSITION_ASSET_TYPE_LABELS[
                assetType as keyof typeof PORTFOLIO_POSITION_ASSET_TYPE_LABELS
              ] ?? 'Sélectionnez un type'}
            </SelectValue>
          </SelectTrigger>
          <SelectContent className="rounded-xl border-border bg-card text-white">
            {portfolioPositionTypeOptions.map((option) => (
              <SelectItem key={option} value={option} size="lg">
                {PORTFOLIO_POSITION_ASSET_TYPE_LABELS[option]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <FormFieldLabel htmlFor="portfolio-position-symbol" optional>
            Symbole
          </FormFieldLabel>
          <Input
            id="portfolio-position-symbol"
            name="symbol"
            placeholder="CW8, AI, BTC"
            maxLength={MAX_PORTFOLIO_POSITION_SYMBOL_LENGTH}
            value={symbol}
            onChange={(event) => setSymbol(event.target.value)}
            disabled={pending}
          />
        </div>

        <div className="space-y-2">
          <FormFieldLabel htmlFor="portfolio-position-isin" optional>
            ISIN
          </FormFieldLabel>
          <Input
            ref={isinInputRef}
            id="portfolio-position-isin"
            name="isin"
            placeholder="LU1681043599"
            maxLength={PORTFOLIO_POSITION_ISIN_LENGTH}
            value={isin}
            onChange={(event) => setIsin(event.target.value.toUpperCase())}
            aria-describedby={state.message ? alertId : undefined}
            disabled={pending}
          />
        </div>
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
