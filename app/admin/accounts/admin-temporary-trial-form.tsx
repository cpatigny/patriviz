'use client';

import { useActionState, useState } from 'react';
import { Clock3 } from 'lucide-react';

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
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { StatusAlert } from '@/components/ui/status-alert';
import { Textarea } from '@/components/ui/textarea';
import {
  BILLING_PLAN_LABELS,
  BILLING_PLANS,
  type PaidBillingPlan,
} from '@/lib/billing/billing-plans';
import { ADMIN_USER_MANAGEMENT_CONFIRMATION_TEXT } from '@/lib/constants/auth';
import { getAdminUserTemporaryTrialSensitiveAction } from '@/lib/constants/sensitive-actions';

import { useAdminSensitiveActionDialogState } from './admin-sensitive-action-dialog-state';
import {
  grantTemporaryTrialAction,
  requestAdminUserManagementReauthAction,
  type GrantTemporaryTrialState,
} from './actions';

const INITIAL_GRANT_TEMPORARY_TRIAL_STATE: GrantTemporaryTrialState = {
  message: null,
  status: 'idle',
};

const TRIAL_DAY_PRESETS = [7, 14, 30, 60, 90] as const;
const CUSTOM_TRIAL_VALUE = 'custom';
const DEFAULT_TRIAL_DAYS = 30;

type AdminTemporaryTrialFormProps = {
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
 * Renders the owner-only flow for granting a temporary Stripe trial.
 *
 * @param props Target identity and current sensitive-auth state.
 * @returns Guarded temporary trial dialog.
 */
export function AdminTemporaryTrialForm({
  currentPlan,
  sensitiveAuthExpiresAt = null,
  sensitiveAuthReady,
  sensitiveActionReturnPath,
  sensitiveActionReturnValue,
  shouldAutoOpen = false,
  userEmail,
  userId,
}: AdminTemporaryTrialFormProps) {
  const [selectedPlan, setSelectedPlan] = useState<PaidBillingPlan>(
    getDefaultTrialPlan(currentPlan),
  );
  const [durationMode, setDurationMode] = useState<string>(
    String(DEFAULT_TRIAL_DAYS),
  );
  const [customTrialDays, setCustomTrialDays] = useState(DEFAULT_TRIAL_DAYS);
  const [state, formAction, pending] = useActionState(
    grantTemporaryTrialAction,
    INITIAL_GRANT_TEMPORARY_TRIAL_STATE,
  );
  const confirmationLabel = userEmail ?? userId;
  const trialDays =
    durationMode === CUSTOM_TRIAL_VALUE
      ? customTrialDays
      : normalizePresetTrialDays(durationMode);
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
    getAdminUserTemporaryTrialSensitiveAction(userId);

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
          Confirmez votre identité avant d&apos;offrir un essai à{' '}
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
          iconStart={<Clock3 aria-hidden="true" className="h-4 w-4" />}
        >
          Offrir un essai
        </ActionButton>
      }
    >
      <AlertDialogHeader>
        <AlertDialogTitle className="text-lg font-semibold text-white">
          Offrir un essai temporaire ?
        </AlertDialogTitle>
        <AlertDialogDescription className="text-sm leading-6 text-zinc-400">
          Patriviz créera directement une subscription Stripe mensuelle en
          période d&apos;essai, sans Checkout et sans carte bancaire initiale.
          Si{' '}
          <span className="font-medium text-zinc-200">{confirmationLabel}</span>{' '}
          ajoute un moyen de paiement, l&apos;abonnement continuera au tarif
          mensuel à la fin de l&apos;essai.
        </AlertDialogDescription>
      </AlertDialogHeader>

      <form action={formAction} className="mt-5 space-y-5">
        <input type="hidden" name="userId" value={userId} />
        <input type="hidden" name="plan" value={selectedPlan} />
        <input type="hidden" name="trialDays" value={trialDays} />

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <label
              className="text-sm font-medium text-zinc-200"
              htmlFor={`temporary-trial-plan-${userId}`}
            >
              Plan offert
            </label>
            <Select
              value={selectedPlan}
              onValueChange={(value) =>
                setSelectedPlan(normalizeTrialPlanValue(value))
              }
            >
              <SelectTrigger
                aria-label="Plan offert"
                className="w-full border-border bg-muted px-3.5 text-white hover:bg-app-fill-hover"
                id={`temporary-trial-plan-${userId}`}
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
          </div>

          <div className="space-y-2">
            <label
              className="text-sm font-medium text-zinc-200"
              htmlFor={`temporary-trial-duration-${userId}`}
            >
              Durée
            </label>
            <Select
              value={durationMode}
              onValueChange={(value) =>
                setDurationMode(value ?? String(DEFAULT_TRIAL_DAYS))
              }
            >
              <SelectTrigger
                aria-label="Durée de l'essai"
                className="w-full border-border bg-muted px-3.5 text-white hover:bg-app-fill-hover"
                id={`temporary-trial-duration-${userId}`}
                size="lg"
              >
                <SelectValue>{getTrialDurationLabel(trialDays)}</SelectValue>
              </SelectTrigger>
              <SelectContent className="rounded-xl border-border bg-card text-white">
                {TRIAL_DAY_PRESETS.map((days) => (
                  <SelectItem key={days} value={String(days)} size="lg">
                    {getTrialDurationLabel(days)}
                  </SelectItem>
                ))}
                <SelectItem value={CUSTOM_TRIAL_VALUE} size="lg">
                  Durée personnalisée
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {durationMode === CUSTOM_TRIAL_VALUE ? (
          <div className="space-y-2">
            <label
              className="text-sm font-medium text-zinc-200"
              htmlFor={`temporary-trial-custom-days-${userId}`}
            >
              Nombre de jours
            </label>
            <Input
              id={`temporary-trial-custom-days-${userId}`}
              max={180}
              min={1}
              name="customTrialDaysDisplay"
              onChange={(event) =>
                setCustomTrialDays(normalizeCustomTrialDays(event.target.value))
              }
              type="number"
              value={customTrialDays}
            />
            <p className="text-xs leading-5 text-muted-foreground">
              La durée personnalisée doit rester comprise entre 1 et 180 jours.
            </p>
          </div>
        ) : null}

        <div className="space-y-2">
          <label
            className="text-sm font-medium text-zinc-200"
            htmlFor={`temporary-trial-note-${userId}`}
          >
            Note interne
          </label>
          <Textarea
            id={`temporary-trial-note-${userId}`}
            maxLength={1_000}
            minLength={12}
            name="internalNote"
            placeholder="Contexte de l'essai : test utilisateur, recherche, support..."
            required
          />
          <p className="text-xs leading-5 text-muted-foreground">
            Cette note reste dans l&apos;audit admin et n&apos;est pas affichée
            à l&apos;utilisateur.
          </p>
        </div>

        <SensitiveConfirmationField
          confirmationState={confirmationState}
          inputId={`temporary-trial-confirmation-${userId}`}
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
            iconStart={<Clock3 aria-hidden="true" className="h-4 w-4" />}
          >
            {pending ? 'Activation...' : "Offrir l'essai"}
          </SensitiveConfirmationSubmitButton>
        </AlertDialogFooter>
      </form>
    </SensitiveActionDialog>
  );
}

function getDefaultTrialPlan(currentPlan: string): PaidBillingPlan {
  return currentPlan === BILLING_PLANS.pro
    ? BILLING_PLANS.pro
    : BILLING_PLANS.essential;
}

function normalizeTrialPlanValue(value: string | null): PaidBillingPlan {
  return value === BILLING_PLANS.pro
    ? BILLING_PLANS.pro
    : BILLING_PLANS.essential;
}

function normalizePresetTrialDays(value: string) {
  const parsed = Number(value);

  return TRIAL_DAY_PRESETS.includes(
    parsed as (typeof TRIAL_DAY_PRESETS)[number],
  )
    ? parsed
    : DEFAULT_TRIAL_DAYS;
}

function normalizeCustomTrialDays(value: string) {
  const parsed = Number(value);

  if (!Number.isFinite(parsed)) {
    return DEFAULT_TRIAL_DAYS;
  }

  return Math.min(Math.max(Math.trunc(parsed), 1), 180);
}

function getTrialDurationLabel(days: number) {
  return `${days} jour${days > 1 ? 's' : ''}`;
}
