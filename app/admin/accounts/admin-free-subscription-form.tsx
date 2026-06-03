'use client';

import { useActionState, useState } from 'react';
import { Gift } from 'lucide-react';

import { SensitiveActionDialog } from '@/components/security/sensitive-action-dialog';
import {
  SensitiveConfirmationField,
  SensitiveConfirmationSubmitButton,
} from '@/components/security/sensitive-confirmation';
import { ActionButton } from '@/components/ui/action';
import {
  AlertDialogCancelButton,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { StatusAlert } from '@/components/ui/status-alert';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  BILLING_PLAN_LABELS,
  BILLING_PLANS,
  type PaidBillingPlan,
} from '@/lib/billing/billing-plans';
import { ADMIN_USER_MANAGEMENT_CONFIRMATION_TEXT } from '@/lib/constants/auth';
import { getAdminUserFreeSubscriptionSensitiveAction } from '@/lib/constants/sensitive-actions';

import { useAdminSensitiveActionDialogState } from './admin-sensitive-action-dialog-state';
import {
  grantFreeSubscriptionAction,
  requestAdminUserManagementReauthAction,
  type GrantFreeSubscriptionState,
} from './actions';

const INITIAL_GRANT_FREE_SUBSCRIPTION_STATE: GrantFreeSubscriptionState = {
  message: null,
  status: 'idle',
};

type AdminFreeSubscriptionFormProps = {
  currentPlan: string;
  sensitiveAuthExpiresAt?: string | null | undefined;
  sensitiveAuthReady: boolean;
  sensitiveActionReturnPath?: string | undefined;
  sensitiveActionReturnValue?: string | undefined;
  shouldAutoOpen?: boolean | undefined;
  userEmail: string | null;
  userId: string;
};

/**
 * Renders the owner-only flow for granting a permanent free paid subscription.
 *
 * @param props Target identity and current sensitive-auth state.
 * @returns Guarded billing grant dialog.
 */
export function AdminFreeSubscriptionForm({
  currentPlan,
  sensitiveAuthExpiresAt = null,
  sensitiveAuthReady,
  sensitiveActionReturnPath,
  sensitiveActionReturnValue,
  shouldAutoOpen = false,
  userEmail,
  userId,
}: AdminFreeSubscriptionFormProps) {
  const [selectedPlan, setSelectedPlan] = useState<PaidBillingPlan>(
    getDefaultGiftedPlan(currentPlan),
  );
  const [state, formAction, pending] = useActionState(
    grantFreeSubscriptionAction,
    INITIAL_GRANT_FREE_SUBSCRIPTION_STATE,
  );
  const confirmationLabel = userEmail ?? userId;
  const {
    confirmationState,
    handleOpenChange,
    handleVerificationExpired,
    requestedOpen,
    setRequestedOpen,
  } = useAdminSensitiveActionDialogState({
    confirmationText: ADMIN_USER_MANAGEMENT_CONFIRMATION_TEXT,
    sensitiveAuthReady,
    shouldAutoOpen,
    state,
  });
  const reauthReturnValue =
    sensitiveActionReturnValue ??
    getAdminUserFreeSubscriptionSensitiveAction(userId);

  return (
    <SensitiveActionDialog
      open={requestedOpen}
      onOpenChange={handleOpenChange}
      isVerified={sensitiveAuthReady}
      verifiedExpiresAt={sensitiveAuthExpiresAt}
      onVerificationExpired={handleVerificationExpired}
      reauthAction={requestAdminUserManagementReauthAction}
      reauthReturnPath={sensitiveActionReturnPath}
      reauthReturnValue={reauthReturnValue}
      reauthDescription={
        <>
          Confirmez votre identité avant d’offrir un abonnement à{' '}
          <span className="font-medium text-zinc-200">{confirmationLabel}</span>
          .
        </>
      }
      trigger={
        <ActionButton
          onClick={() => setRequestedOpen(true)}
          type="button"
          variant="surface"
          size="compact"
          iconStart={<Gift aria-hidden="true" className="h-4 w-4" />}
        >
          Offrir un abonnement
        </ActionButton>
      }
    >
      <AlertDialogHeader>
        <AlertDialogTitle className="text-lg font-semibold text-white">
          Offrir un abonnement permanent ?
        </AlertDialogTitle>
        <AlertDialogDescription className="text-sm leading-6 text-zinc-400">
          Patriviz créera un abonnement Stripe réel avec une réduction interne
          de 100&nbsp;% permanente. Aucune carte bancaire ne sera demandée à{' '}
          <span className="font-medium text-zinc-200">{confirmationLabel}</span>
          .
        </AlertDialogDescription>
      </AlertDialogHeader>

      <form action={formAction} className="mt-5 space-y-5">
        <input type="hidden" name="userId" value={userId} />

        <div className="space-y-2">
          <input type="hidden" name="plan" value={selectedPlan} />
          <label
            className="text-sm font-medium text-zinc-200"
            htmlFor={`free-subscription-plan-${userId}`}
          >
            Plan offert
          </label>
          <Select
            value={selectedPlan}
            onValueChange={(value) =>
              setSelectedPlan(normalizeGiftedPlanValue(value))
            }
          >
            <SelectTrigger
              aria-label="Plan offert"
              className="w-full border-border bg-muted px-3.5 text-white hover:bg-app-fill-hover"
              id={`free-subscription-plan-${userId}`}
              size="lg"
            >
              <SelectValue>{BILLING_PLAN_LABELS[selectedPlan]}</SelectValue>
            </SelectTrigger>
            <SelectContent className="rounded-xl border-border bg-card text-white">
              <SelectItem value={BILLING_PLANS.essential} size="lg">
                {BILLING_PLAN_LABELS[BILLING_PLANS.essential]}
              </SelectItem>
              <SelectItem value={BILLING_PLANS.pro} size="lg">
                {BILLING_PLAN_LABELS[BILLING_PLANS.pro]}
              </SelectItem>
            </SelectContent>
          </Select>
          <p className="text-xs leading-5 text-muted-foreground">
            Les plans déjà payants doivent être gérés dans Stripe avant
            d’attribuer un abonnement offert.
          </p>
        </div>

        <SensitiveConfirmationField
          confirmationState={confirmationState}
          inputId={`free-subscription-confirmation-${userId}`}
          label={`Saisissez ${ADMIN_USER_MANAGEMENT_CONFIRMATION_TEXT}`}
          text={ADMIN_USER_MANAGEMENT_CONFIRMATION_TEXT}
        />

        {state.message ? (
          <StatusAlert
            className="rounded-xl !px-3 !py-3"
            variant={state.status === 'success' ? 'success' : 'error'}
            description={state.message}
          />
        ) : null}

        <AlertDialogFooter>
          <AlertDialogCancelButton>Annuler</AlertDialogCancelButton>
          <SensitiveConfirmationSubmitButton
            variant="primary"
            className="w-full sm:w-auto"
            confirmationState={confirmationState}
            pending={pending}
            iconStart={<Gift aria-hidden="true" className="h-4 w-4" />}
          >
            {pending ? 'Activation…' : 'Offrir l’abonnement'}
          </SensitiveConfirmationSubmitButton>
        </AlertDialogFooter>
      </form>
    </SensitiveActionDialog>
  );
}

function getDefaultGiftedPlan(currentPlan: string): PaidBillingPlan {
  return currentPlan === BILLING_PLANS.pro
    ? BILLING_PLANS.pro
    : BILLING_PLANS.essential;
}

function normalizeGiftedPlanValue(value: string | null): PaidBillingPlan {
  return value === BILLING_PLANS.pro
    ? BILLING_PLANS.pro
    : BILLING_PLANS.essential;
}
