'use client';

/**
 * @fileoverview Dialog and form for creating one support-to-support arbitrage.
 */

import { ArrowLeftRight } from 'lucide-react';
import { useActionState, useEffect, useRef, useState } from 'react';

import { CurrencyInput } from '@/components/ui/currency-input';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import {
  DialogFormHeader,
  SecondaryDialogTrigger,
} from '@/components/ui/dialog-form';
import { FormFieldLabel } from '@/components/ui/form-field-label';
import { Input } from '@/components/ui/input';
import { StatusAlert } from '@/components/ui/status-alert';
import { PORTFOLIO_TRANSACTION_KINDS } from '@/lib/constants/portfolio';
import { useActionStateFeedback } from '@/lib/hooks/use-action-state-feedback';
import { isPortfolioArbitrageAllowedForAccountKind } from '@/lib/portfolio/portfolio-transaction-kind-policy';
import type {
  PortfolioAccountKind,
  PortfolioPositionHoldingSummary,
  PortfolioTransactionSummary,
} from '@/lib/types/portfolio';

import { AccountDialogFormActions } from './account-detail-section-primitives';
import {
  getEmptySellHoldingWarning,
  getSellExceedsHoldingWarning,
  SellHoldingWarning,
} from './portfolio-transaction-form-fields';
import {
  getTodayDateInputValue,
  PortfolioDateField,
} from './portfolio-date-field';
import { PortfolioPositionComboboxField } from './portfolio-position-combobox-field';
import { type PortfolioTransactionFormState } from './portfolio-transaction-form-state';
import { createPortfolioArbitrageAction } from '../_actions/transaction-actions';
import { useAccountDetailMutationDialog } from '../_hooks/use-account-detail-mutation-dialog';

type AddPortfolioArbitrageDialogProps = {
  accountId: string;
  accountKind: PortfolioAccountKind;
  onTransactionsCreated?:
    | ((transactions: readonly PortfolioTransactionSummary[]) => void)
    | undefined;
  positions: PortfolioPositionHoldingSummary[];
};

const INITIAL_PORTFOLIO_ARBITRAGE_FORM_STATE: PortfolioTransactionFormState = {
  amountError: null,
  focusField: null,
  message: null,
  status: 'idle',
};

/**
 * Renders the arbitrage dialog trigger when the account wrapper supports it.
 */
export function AddPortfolioArbitrageDialog({
  accountId,
  accountKind,
  onTransactionsCreated,
  positions,
}: AddPortfolioArbitrageDialogProps) {
  const { closeAndRefresh, dialogOpen, setDialogOpen } =
    useAccountDetailMutationDialog({});

  if (!isPortfolioArbitrageAllowedForAccountKind(accountKind)) {
    return null;
  }

  return (
    <Dialog
      open={dialogOpen}
      onOpenChange={setDialogOpen}
      disablePointerDismissal
    >
      <SecondaryDialogTrigger>
        <ArrowLeftRight aria-hidden="true" className="h-4 w-4" />
        <span>Ajouter un arbitrage</span>
      </SecondaryDialogTrigger>

      <DialogContent>
        <DialogFormHeader
          label="Arbitrage"
          title="Ajouter un arbitrage"
          description="Déplacez un montant d’un support source vers un support cible. L’app enregistrera les deux lignes d’opération ensemble."
        />

        <div className="mt-6">
          <AddPortfolioArbitrageForm
            accountId={accountId}
            accountKind={accountKind}
            positions={positions}
            onCancel={() => setDialogOpen(false)}
            onSuccess={(state) => {
              if (state.transactions) {
                onTransactionsCreated?.(state.transactions);
              }

              closeAndRefresh();
            }}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}

function AddPortfolioArbitrageForm({
  accountId,
  accountKind,
  onCancel,
  onSuccess,
  positions,
}: {
  accountId: string;
  accountKind: PortfolioAccountKind;
  onCancel: () => void;
  onSuccess: (state: PortfolioTransactionFormState) => void;
  positions: PortfolioPositionHoldingSummary[];
}) {
  const amountInputRef = useRef<HTMLInputElement>(null);
  const dateButtonRef = useRef<HTMLButtonElement>(null);
  const feeAmountInputRef = useRef<HTMLInputElement>(null);
  const sourcePositionInputRef = useRef<HTMLInputElement>(null);
  const targetPositionInputRef = useRef<HTMLInputElement>(null);
  const [amount, setAmount] = useState('');
  const [executedAt, setExecutedAt] = useState(() => getTodayDateInputValue());
  const [sourcePositionId, setSourcePositionId] = useState('');
  const [targetPositionId, setTargetPositionId] = useState('');
  const [state, formAction, pending] = useActionState(
    createPortfolioArbitrageAction,
    INITIAL_PORTFOLIO_ARBITRAGE_FORM_STATE,
  );
  const alertId = 'portfolio-arbitrage-form-alert';
  const sourcePosition =
    positions.find((position) => position.id === sourcePositionId) ?? null;
  const amountMax =
    sourcePosition?.holdingMetric === 'AMOUNT'
      ? sourcePosition.holdingValue
      : undefined;
  const amountWarning = getSellExceedsHoldingWarning(
    accountKind,
    PORTFOLIO_TRANSACTION_KINDS.arbitrageOut,
    amount,
    sourcePosition,
  );
  const emptySourceWarning = getEmptySellHoldingWarning(
    accountKind,
    PORTFOLIO_TRANSACTION_KINDS.arbitrageOut,
    sourcePosition,
  );

  useActionStateFeedback(state, {
    onSuccess: () => onSuccess(state),
  });

  useEffect(() => {
    if (state.focusField === 'amount') {
      amountInputRef.current?.focus();
      return;
    }

    if (state.focusField === 'executedAt') {
      dateButtonRef.current?.focus();
      return;
    }

    if (state.focusField === 'feeAmount') {
      feeAmountInputRef.current?.focus();
      return;
    }

    if (state.focusField === 'positionId') {
      sourcePositionInputRef.current?.focus();
    }
  }, [state.focusField]);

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

      <PortfolioPositionComboboxField
        ref={sourcePositionInputRef}
        alertId={alertId}
        ariaLabel="Support source"
        id="portfolio-arbitrage-source-position"
        disabled={pending}
        label="Support source"
        name="sourcePositionId"
        positions={positions}
        required
        selectedPositionId={sourcePositionId}
        showAlertDescription={Boolean(state.message)}
        onValueChange={setSourcePositionId}
      />

      <PortfolioPositionComboboxField
        ref={targetPositionInputRef}
        alertId={alertId}
        ariaLabel="Support cible"
        id="portfolio-arbitrage-target-position"
        disabled={pending}
        label="Support cible"
        name="targetPositionId"
        positions={positions.filter(
          (position) => position.id !== sourcePositionId,
        )}
        required
        selectedPositionId={targetPositionId}
        showAlertDescription={Boolean(state.message)}
        onValueChange={setTargetPositionId}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <PortfolioDateField
          ariaLabel="Date de l’opération (requis)"
          buttonRef={dateButtonRef}
          describedBy={state.message ? alertId : undefined}
          disabled={pending}
          hiddenInputName="executedAt"
          label="Date de l’opération"
          value={executedAt}
          onChange={setExecutedAt}
        />

        <div className="space-y-2">
          <FormFieldLabel htmlFor="portfolio-arbitrage-amount" required>
            Montant arbitré
          </FormFieldLabel>
          <CurrencyInput
            ref={amountInputRef}
            id="portfolio-arbitrage-amount"
            name="amount"
            min="0.01"
            max={amountMax}
            step="0.01"
            required
            disabled={pending}
            placeholder="1000"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            aria-describedby={state.message ? alertId : undefined}
            aria-invalid={state.amountError ? 'true' : undefined}
          />
        </div>
      </div>

      <SellHoldingWarning
        accountKind={accountKind}
        emptyDescription={emptySourceWarning}
        exceedsDescription={amountWarning}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <FormFieldLabel htmlFor="portfolio-arbitrage-fee-amount">
            Frais
          </FormFieldLabel>
          <CurrencyInput
            ref={feeAmountInputRef}
            id="portfolio-arbitrage-fee-amount"
            name="feeAmount"
            min="0"
            max={getArbitrageFeeAmountMax(amount)}
            step="0.01"
            disabled={pending}
            placeholder="5"
            aria-describedby={state.message ? alertId : undefined}
          />
        </div>

        <div className="space-y-2">
          <FormFieldLabel htmlFor="portfolio-arbitrage-description">
            Note
          </FormFieldLabel>
          <Input
            id="portfolio-arbitrage-description"
            name="description"
            maxLength={160}
            disabled={pending}
            placeholder="Réallocation vers support actions..."
          />
        </div>
      </div>

      <AccountDialogFormActions
        onCancel={onCancel}
        pending={pending}
        pendingLabel="Ajout..."
        submitLabel="Ajouter"
      />
    </form>
  );
}

function getArbitrageFeeAmountMax(amount: string) {
  const minorUnits = parseMoneyInputMinorUnits(amount);

  if (minorUnits === null || minorUnits <= 1) {
    return undefined;
  }

  return formatMoneyInputMinorUnits(minorUnits - 1);
}

function parseMoneyInputMinorUnits(value: string) {
  const normalizedValue = value.trim().replace(',', '.');

  if (!/^\d+(?:\.\d{0,2})?$/.test(normalizedValue)) {
    return null;
  }

  const [integerPart = '0', decimalPart = ''] = normalizedValue.split('.');

  return Number(integerPart) * 100 + Number(decimalPart.padEnd(2, '0'));
}

function formatMoneyInputMinorUnits(minorUnits: number) {
  const euros = Math.floor(minorUnits / 100);
  const cents = String(minorUnits % 100).padStart(2, '0');

  return `${euros}.${cents}`;
}
