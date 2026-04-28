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
  type CreatePortfolioPositionState,
} from './actions';

const INITIAL_CREATE_PORTFOLIO_POSITION_STATE: CreatePortfolioPositionState = {
  focusField: null,
  labelError: null,
  message: null,
  quantityError: null,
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

function focusField(
  target: CreatePortfolioPositionState['focusField'],
  refs: {
    isin: React.RefObject<HTMLInputElement | null>;
    label: React.RefObject<HTMLInputElement | null>;
    quantity: React.RefObject<HTMLInputElement | null>;
  },
) {
  switch (target) {
    case 'label':
      refs.label.current?.focus();
      return;
    case 'isin':
      refs.isin.current?.focus();
      return;
    case 'quantity':
      refs.quantity.current?.focus();
      return;
    case null:
      return;
    default:
      return;
  }
}

/**
 * Client form for creating a manual position inside one investment account.
 */
export function AddPortfolioPositionForm({
  accountId,
  onSuccess,
}: {
  accountId: string;
  onSuccess?: () => void;
}) {
  const labelInputRef = useRef<HTMLInputElement>(null);
  const isinInputRef = useRef<HTMLInputElement>(null);
  const quantityInputRef = useRef<HTMLInputElement>(null);
  const lastHandledSuccessMessageRef = useRef<string | null>(null);
  const [label, setLabel] = useState('');
  const [assetType, setAssetType] = useState<string>(
    DEFAULT_PORTFOLIO_POSITION_ASSET_TYPE,
  );
  const [symbol, setSymbol] = useState('');
  const [isin, setIsin] = useState('');
  const [quantity, setQuantity] = useState('');
  const [state, formAction, pending] = useActionState(
    createPortfolioPositionAction,
    INITIAL_CREATE_PORTFOLIO_POSITION_STATE,
  );

  useEffect(() => {
    if (state.status === 'success' && state.message) {
      if (lastHandledSuccessMessageRef.current === state.message) {
        return;
      }

      lastHandledSuccessMessageRef.current = state.message;
      queueMicrotask(() => {
        setLabel('');
        setAssetType(DEFAULT_PORTFOLIO_POSITION_ASSET_TYPE);
        setSymbol('');
        setIsin('');
        setQuantity('');
      });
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
      quantity: quantityInputRef,
    });
  }, [onSuccess, state.focusField, state.message, state.status]);

  const alertId = 'portfolio-position-form-alert';

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="accountId" value={accountId} />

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

      <div className="space-y-2">
        <FormFieldLabel htmlFor="portfolio-position-quantity" required>
          Quantité
        </FormFieldLabel>
        <Input
          ref={quantityInputRef}
          id="portfolio-position-quantity"
          name="quantity"
          type="number"
          inputMode="decimal"
          min="0.00000001"
          step="any"
          placeholder="10"
          required
          value={quantity}
          onChange={(event) => setQuantity(event.target.value)}
          aria-describedby={state.message ? alertId : undefined}
          aria-invalid={state.quantityError ? 'true' : undefined}
          disabled={pending}
        />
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
          'Ajouter la position'
        )}
      </Button>
    </form>
  );
}
