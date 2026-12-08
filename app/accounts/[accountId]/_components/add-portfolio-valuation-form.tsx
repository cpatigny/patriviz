'use client';

/**
 * @fileoverview Shared form used to add one dated batch of manual valuation
 * snapshots across several positions.
 */

import {
  useActionState,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

import { Dialog, DialogContent } from '@/components/ui/dialog';
import { StatusAlert } from '@/components/ui/status-alert';
import { BILLING_PLANS, type BillingPlan } from '@/lib/billing/billing-plans';
import { isBillingQuotaErrorMessage } from '@/lib/billing/billing-quota-messages';
import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
import { useActionStateFeedback } from '@/lib/hooks/use-action-state-feedback';
import { getPortfolioAccountBehavior } from '@/lib/portfolio/portfolio-account-behavior';
import type {
  PortfolioAccountKind,
  PortfolioPositionHoldingSummary,
  PortfolioPositionLatestValuationSummary,
} from '@/lib/types/portfolio';
import { isValidDateOnlyString } from '@/lib/validation/date-only';

import {
  getTodayDateInputValue,
  isDateInputAfterMaximum,
  isDateInputBeforeMinimum,
  PortfolioDateField,
} from './portfolio-date-field';
import { BillingQuotaUpgradeDialogContent } from '../../billing-quota-upgrade-dialog-content';
import { useBillingQuotaDialogState } from '../../use-billing-quota-dialog-state';
import { AccountDialogFormActions } from './account-detail-section-primitives';
import { PortfolioValuationPositionFields } from './portfolio-valuation-position-fields';
import { type PortfolioValuationFormState } from './portfolio-valuation-form-state';
import {
  useValuationClientSlowTiming,
  type ValuationClientSlowTimingControls,
} from '../_hooks/use-valuation-client-slow-timing';

const INITIAL_PORTFOLIO_VALUATION_FORM_STATE: PortfolioValuationFormState = {
  focusField: null,
  message: null,
  status: 'idle',
  valueError: null,
};
const ACCOUNT_HISTORY_BEFORE_OPENED_MESSAGE =
  'La date ne peut pas être antérieure à l’ouverture du compte.';
const FUTURE_HISTORY_DATE_MESSAGE = 'La date ne peut pas être dans le futur.';

type PortfolioValuationFormValues = {
  accountId: string;
  valuesByPositionId?: Record<string, string> | undefined;
  valuedAt: string;
};

type AddPortfolioValuationFormProps = {
  action: (
    state: PortfolioValuationFormState,
    formData: FormData,
  ) => Promise<PortfolioValuationFormState>;
  accountKind: PortfolioAccountKind;
  accountOpenedAt?: string | undefined;
  currentPlan?: BillingPlan;
  initialValues: PortfolioValuationFormValues;
  isAccountOnboarding?: boolean;
  loadPreviousValuations?:
    | ((
        accountId: string,
        valuedAt: string,
      ) => Promise<PortfolioPositionLatestValuationSummary[]>)
    | undefined;
  onCancel?: () => void;
  onSuccess?: (
    state: PortfolioValuationFormState,
    timing: ValuationClientSlowTimingControls,
  ) => void;
  positions: PortfolioPositionHoldingSummary[];
};

/**
 * Shared manual valuation snapshot form.
 */
export function AddPortfolioValuationForm({
  action,
  accountKind,
  accountOpenedAt,
  currentPlan = BILLING_PLANS.free,
  initialValues,
  isAccountOnboarding = false,
  loadPreviousValuations,
  onCancel,
  onSuccess,
  positions,
}: AddPortfolioValuationFormProps) {
  const dateButtonRef = useRef<HTMLInputElement>(null);
  const valueInputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const [valuedAt, setValuedAt] = useState(
    () => initialValues.valuedAt || getTodayDateInputValue(),
  );
  const [valuesByPositionId, setValuesByPositionId] = useState<
    Record<string, string>
  >(() => initialValues.valuesByPositionId ?? {});
  const handleFormAction = useCallback(
    async (
      previousState: PortfolioValuationFormState,
      formData: FormData,
    ): Promise<PortfolioValuationFormState> => {
      return action(previousState, formData);
    },
    [action],
  );
  const [state, formAction, pending] = useActionState(
    handleFormAction,
    INITIAL_PORTFOLIO_VALUATION_FORM_STATE,
  );
  const slowTiming = useValuationClientSlowTiming(
    'create',
    pending,
    state.status,
  );
  const quotaDialog = useBillingQuotaDialogState(state);
  const todayDateInputValue = getTodayDateInputValue();
  const dateBoundaryError = getPortfolioHistoryDateBoundaryError({
    accountOpenedAt,
    todayDateInputValue,
    value: valuedAt,
  });
  const { accountId } = initialValues;
  const referenceDate =
    !dateBoundaryError && isValidDateOnlyString(valuedAt) ? valuedAt : null;
  const [previousValuations, setPreviousValuations] = useState<{
    accountId: string;
    date: string;
    byPositionId: ReadonlyMap<string, PortfolioPositionLatestValuationSummary>;
  }>();

  useEffect(() => {
    if (!loadPreviousValuations || !referenceDate) {
      return;
    }

    let active = true;
    void loadPreviousValuations(accountId, referenceDate).then(
      (valuations) => {
        if (active) {
          setPreviousValuations({
            accountId,
            date: referenceDate,
            byPositionId: new Map(
              valuations.map((valuation) => [
                valuation.portfolioPositionId,
                valuation,
              ]),
            ),
          });
        }
      },
      () => {
        if (active) {
          setPreviousValuations(undefined);
        }
      },
    );

    return () => {
      active = false;
    };
  }, [accountId, loadPreviousValuations, referenceDate]);

  useActionStateFeedback(state, {
    onSuccess: () => {
      slowTiming.markOnSuccess();
      setValuesByPositionId({});
      onSuccess?.(state, slowTiming);
    },
  });

  useEffect(() => {
    if (state.status === 'success') {
      return;
    }

    if (state.focusField === 'valuedAt') {
      dateButtonRef.current?.focus();
      return;
    }

    if (state.focusField === 'value') {
      valueInputRefs.current.find(Boolean)?.focus();
    }
  }, [state.focusField, state.status]);

  return (
    <>
      <form
        action={formAction}
        className="space-y-4"
        onSubmit={(event) => {
          quotaDialog.resetDismissal();

          if (!dateBoundaryError) {
            slowTiming.markSubmit();
            return;
          }

          event.preventDefault();
          dateButtonRef.current?.focus();
        }}
      >
        <input type="hidden" name="accountId" value={initialValues.accountId} />

        {state.status === 'error' &&
        state.message &&
        !isBillingQuotaErrorMessage(state.message) ? (
          <StatusAlert
            variant="error"
            title="Impossible d’enregistrer ces valorisations"
            description={state.message}
            className="rounded-xl"
          />
        ) : null}

        <PortfolioDateField
          ariaLabel="Date de valorisation (requis)"
          buttonRef={dateButtonRef}
          disabled={pending}
          error={dateBoundaryError ?? undefined}
          hiddenInputName="valuedAt"
          label="Date de valorisation"
          max={todayDateInputValue}
          value={valuedAt}
          onChange={setValuedAt}
        />

        <StatusAlert
          className="rounded-xl"
          description={getPortfolioValuationImpactDescription(accountKind)}
          title="Impact de la valorisation"
          variant="info"
        />

        <PortfolioValuationPositionFields
          accountKind={accountKind}
          disabled={pending}
          isAccountOnboarding={isAccountOnboarding}
          onInputRef={(index, element) => {
            valueInputRefs.current[index] = element;
          }}
          onValueChange={(positionId, value) =>
            setValuesByPositionId((currentValues) => ({
              ...currentValues,
              [positionId]: value,
            }))
          }
          positions={positions}
          previousValuationsByPositionId={
            previousValuations?.accountId === accountId &&
            previousValuations.date === referenceDate
              ? previousValuations.byPositionId
              : undefined
          }
          valueError={state.valueError}
          valuesByPositionId={valuesByPositionId}
        />

        <AccountDialogFormActions
          disabled={Boolean(dateBoundaryError)}
          onCancel={onCancel}
          pending={pending}
          pendingLabel="Enregistrement…"
          submitLabel={getPortfolioValuationSubmitLabel(accountKind)}
        />
      </form>

      <Dialog open={quotaDialog.open} onOpenChange={quotaDialog.onOpenChange}>
        <DialogContent>
          <BillingQuotaUpgradeDialogContent
            currentPlan={currentPlan}
            reason="valuations"
          />
        </DialogContent>
      </Dialog>
    </>
  );
}

function getPortfolioHistoryDateBoundaryError({
  accountOpenedAt,
  todayDateInputValue,
  value,
}: {
  accountOpenedAt: string | undefined;
  todayDateInputValue: string;
  value: string;
}) {
  if (isDateInputBeforeMinimum(value, accountOpenedAt)) {
    return ACCOUNT_HISTORY_BEFORE_OPENED_MESSAGE;
  }

  if (isDateInputAfterMaximum(value, todayDateInputValue)) {
    return FUTURE_HISTORY_DATE_MESSAGE;
  }

  return null;
}

function getPortfolioValuationSubmitLabel(accountKind: PortfolioAccountKind) {
  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.termDeposit) {
    return 'Ajouter la valeur du compte';
  }

  const presentationFamily =
    getPortfolioAccountBehavior(accountKind).presentationFamily;

  if (presentationFamily === 'balance') {
    return 'Ajouter le solde relevé';
  }

  return 'Ajouter les valorisations';
}

function getPortfolioValuationImpactDescription(
  accountKind: PortfolioAccountKind,
) {
  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.termDeposit) {
    return 'Cette valeur met à jour le montant utilisé par le tableau de bord et les analyses. Elle ne crée aucun versement, retrait ni intérêt.';
  }

  const presentationFamily =
    getPortfolioAccountBehavior(accountKind).presentationFamily;

  if (presentationFamily === 'balance') {
    return 'Ce solde relevé met à jour la valeur affichée pour ce compte. Il ne crée aucun versement, retrait ni intérêt.';
  }

  if (presentationFamily === 'support') {
    return 'Cette valorisation met à jour la valeur des supports à cette date. Elle ne modifie pas vos opérations ni le montant investi.';
  }

  return 'Cette valorisation met à jour la valeur de vos supports à cette date. Elle ne modifie pas vos opérations, vos liquidités ni votre prix de revient.';
}
