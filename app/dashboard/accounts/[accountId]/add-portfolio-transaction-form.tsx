'use client';

import { format } from 'date-fns';
import { CalendarDays } from 'lucide-react';
import {
  type RefObject,
  useActionState,
  useEffect,
  useRef,
  useState,
} from 'react';

import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { FormFieldLabel } from '@/components/ui/form-field-label';
import { Input } from '@/components/ui/input';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { StatusAlert } from '@/components/ui/status-alert';
import {
  PORTFOLIO_TRANSACTION_KINDS,
  PORTFOLIO_TRANSACTION_KIND_LABELS,
} from '@/lib/constants/portfolio';
import { appFormControlClassName } from '@/lib/styles/form-controls';
import { cn } from '@/lib/utils';
import { MAX_PORTFOLIO_TRANSACTION_DESCRIPTION_LENGTH } from '@/lib/validation/portfolio-transactions';

import { type PortfolioTransactionFormState } from './portfolio-transaction-form-state';

const DEFAULT_PORTFOLIO_TRANSACTION_KIND =
  PORTFOLIO_TRANSACTION_KINDS.cashDeposit;

const INITIAL_PORTFOLIO_TRANSACTION_FORM_STATE: PortfolioTransactionFormState =
  {
    amountError: null,
    focusField: null,
    message: null,
    status: 'idle',
  };

const portfolioTransactionKindOptions = [
  PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
  PORTFOLIO_TRANSACTION_KINDS.cashWithdrawal,
  PORTFOLIO_TRANSACTION_KINDS.dividend,
  PORTFOLIO_TRANSACTION_KINDS.fee,
] as const;

export type PortfolioTransactionFormValues = {
  accountId: string;
  amount: string;
  description: string;
  executedAt: string;
  kind: string;
};

type PortfolioTransactionFormProps = {
  action: (
    state: PortfolioTransactionFormState,
    formData: FormData,
  ) => Promise<PortfolioTransactionFormState>;
  initialValues: PortfolioTransactionFormValues;
  onCancel?: () => void;
  onSuccess?: () => void;
};

/**
 * Shared portfolio-transaction form used for account transaction creation.
 */
export function AddPortfolioTransactionForm({
  action,
  initialValues,
  onCancel,
  onSuccess,
}: PortfolioTransactionFormProps) {
  const amountInputRef = useRef<HTMLInputElement>(null);
  const executedAtButtonRef = useRef<HTMLButtonElement>(null);
  const lastHandledSuccessMessageRef = useRef<string | null>(null);
  const [kind, setKind] = useState(initialValues.kind);
  const [executedAt, setExecutedAt] = useState(initialValues.executedAt);
  const [amount, setAmount] = useState(initialValues.amount);
  const [description, setDescription] = useState(initialValues.description);
  const [state, formAction, pending] = useActionState(
    action,
    INITIAL_PORTFOLIO_TRANSACTION_FORM_STATE,
  );

  useEffect(() => {
    if (state.status === 'success' && state.message) {
      if (lastHandledSuccessMessageRef.current === state.message) {
        return;
      }

      lastHandledSuccessMessageRef.current = state.message;

      queueMicrotask(() => {
        setKind(DEFAULT_PORTFOLIO_TRANSACTION_KIND);
        setAmount('');
        setDescription('');
      });

      amountInputRef.current?.focus();
      toast.success(state.message);
      onSuccess?.();
      return;
    }

    if (state.status !== 'success') {
      lastHandledSuccessMessageRef.current = null;
    }

    if (state.focusField === 'amount') {
      amountInputRef.current?.focus();
      return;
    }

    if (state.focusField === 'executedAt') {
      executedAtButtonRef.current?.focus();
    }
  }, [onSuccess, state.focusField, state.message, state.status]);

  const alertId = 'portfolio-transaction-form-alert';

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="accountId" value={initialValues.accountId} />

      {state.status === 'error' && state.message ? (
        <StatusAlert
          id={alertId}
          className="rounded-xl !px-4 !py-4"
          variant="error"
          description={state.message}
        />
      ) : null}

      <div className="space-y-2">
        <FormFieldLabel required>Type d’opération</FormFieldLabel>
        <input type="hidden" name="kind" value={kind} />
        <Select
          value={kind}
          onValueChange={(value) =>
            setKind(value ?? DEFAULT_PORTFOLIO_TRANSACTION_KIND)
          }
        >
          <SelectTrigger
            className="w-full border-border bg-muted px-3.5 text-white hover:bg-app-fill-hover"
            size="lg"
            disabled={pending}
          >
            <SelectValue placeholder="Sélectionnez un type">
              {PORTFOLIO_TRANSACTION_KIND_LABELS[
                kind as keyof typeof PORTFOLIO_TRANSACTION_KIND_LABELS
              ] ?? 'Sélectionnez un type'}
            </SelectValue>
          </SelectTrigger>
          <SelectContent className="rounded-xl border-border bg-card text-white">
            {portfolioTransactionKindOptions.map((option) => (
              <SelectItem key={option} value={option} size="lg">
                {PORTFOLIO_TRANSACTION_KIND_LABELS[option]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <PortfolioTransactionDateField
          alertId={alertId}
          buttonRef={executedAtButtonRef}
          disabled={pending}
          executedAt={executedAt}
          onChange={setExecutedAt}
          showAlertDescription={Boolean(state.message)}
        />

        <div className="space-y-2">
          <FormFieldLabel htmlFor="portfolio-transaction-amount" required>
            Montant
          </FormFieldLabel>
          <Input
            ref={amountInputRef}
            id="portfolio-transaction-amount"
            name="amount"
            type="number"
            inputMode="decimal"
            min="0.01"
            step="0.01"
            placeholder="500"
            required
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            aria-describedby={state.message ? alertId : undefined}
            aria-invalid={state.amountError ? 'true' : undefined}
            disabled={pending}
          />
        </div>
      </div>

      <div className="space-y-2">
        <FormFieldLabel htmlFor="portfolio-transaction-description" optional>
          Libellé
        </FormFieldLabel>
        <Input
          id="portfolio-transaction-description"
          name="description"
          placeholder="Virement entrant, dividende Air Liquide..."
          maxLength={MAX_PORTFOLIO_TRANSACTION_DESCRIPTION_LENGTH}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          disabled={pending}
        />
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
              <span>Ajout...</span>
            </>
          ) : (
            'Ajouter'
          )}
        </Button>
      </div>
    </form>
  );
}

type PortfolioTransactionDateFieldProps = {
  alertId: string;
  buttonRef: RefObject<HTMLButtonElement | null>;
  disabled: boolean;
  executedAt: string;
  onChange: (nextValue: string) => void;
  showAlertDescription: boolean;
};

function PortfolioTransactionDateField({
  alertId,
  buttonRef,
  disabled,
  executedAt,
  onChange,
  showAlertDescription,
}: PortfolioTransactionDateFieldProps) {
  const selectedDate = getDateFromInputValue(executedAt);
  const [isOpen, setIsOpen] = useState(false);
  const [displayMonth, setDisplayMonth] = useState<Date>(
    () => selectedDate ?? new Date(),
  );
  const today = new Date();
  const startMonth = new Date(today.getFullYear() - 30, 0, 1);
  const endMonth = new Date(today.getFullYear() + 1, 11, 1);

  return (
    <div className="space-y-2">
      <FormFieldLabel required>Date de l’opération</FormFieldLabel>
      <input type="hidden" name="executedAt" value={executedAt} />
      <Popover open={isOpen} onOpenChange={setIsOpen}>
        <PopoverTrigger
          render={
            <Button
              ref={buttonRef}
              type="button"
              variant="outline"
              size="lg"
              className={cn(
                appFormControlClassName,
                'h-11 w-full justify-between rounded-xl px-3.5 text-left font-normal hover:bg-app-fill-hover',
                !selectedDate && 'text-app-text-subtle',
              )}
              aria-label="Date de l’opération (requis)"
              aria-describedby={showAlertDescription ? alertId : undefined}
              disabled={disabled}
            >
              <span>
                {selectedDate
                  ? format(selectedDate, 'dd/MM/yyyy')
                  : 'Sélectionnez une date'}
              </span>
              <CalendarDays
                aria-hidden="true"
                className="h-4 w-4 text-app-text-subtle"
              />
            </Button>
          }
        />
        <PopoverContent
          align="start"
          className="w-auto overflow-hidden rounded-xl border-border bg-card p-0"
        >
          <Calendar
            mode="single"
            selected={selectedDate ?? undefined}
            month={displayMonth}
            onMonthChange={setDisplayMonth}
            startMonth={startMonth}
            endMonth={endMonth}
            onSelect={(date) => {
              if (!date) {
                return;
              }

              onChange(formatDateInputValue(date));
              setDisplayMonth(date);
              setIsOpen(false);
            }}
          />
        </PopoverContent>
      </Popover>
    </div>
  );
}

function getDateFromInputValue(value: string) {
  if (!value) {
    return null;
  }

  const [year, month, day] = value.split('-').map(Number);

  if (!year || !month || !day) {
    return null;
  }

  return new Date(year, month - 1, day);
}

function formatDateInputValue(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}
