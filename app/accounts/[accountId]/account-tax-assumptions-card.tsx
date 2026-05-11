'use client';

import { useActionState, useId, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { FormFieldLabel } from '@/components/ui/form-field-label';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITY_LABELS,
  PORTFOLIO_TAX_EXIT_MODE_LABELS,
} from '@/lib/constants/portfolio';
import {
  getPortfolioAccountTaxAssumptionSupport,
  supportsPortfolioAccountTaxAssumptions,
} from '@/lib/portfolio/portfolio-tax-assumptions';
import type {
  PortfolioAccountSummary,
  PortfolioPerContributionDeductibility,
  PortfolioTaxExitMode,
} from '@/lib/types/portfolio';
import { useActionStateFeedback } from '@/lib/hooks/use-action-state-feedback';

import {
  updatePortfolioAccountTaxAssumptionsAction,
  type PortfolioAccountTaxAssumptionsFormState,
} from '../actions';

const INITIAL_TAX_ASSUMPTIONS_FORM_STATE: PortfolioAccountTaxAssumptionsFormState =
  {
    message: null,
    perContributionDeductibilityError: null,
    status: 'idle',
    taxExitModeError: null,
  };

type AccountTaxAssumptionsCardProps = {
  account: Pick<
    PortfolioAccountSummary,
    'id' | 'kind' | 'perContributionDeductibility' | 'taxExitMode'
  >;
  readOnly: boolean;
};

/**
 * Renders optional fiscal assumptions for account types that need extra
 * information before tax estimates can become more precise.
 *
 * @param props Current account and read-only state.
 * @returns Account fiscal assumption form, or nothing for unsupported accounts.
 */
export function AccountTaxAssumptionsCard({
  account,
  readOnly,
}: AccountTaxAssumptionsCardProps) {
  const support = getPortfolioAccountTaxAssumptionSupport(account.kind);

  if (!supportsPortfolioAccountTaxAssumptions(account.kind)) {
    return null;
  }

  return (
    <AccountTaxAssumptionsForm
      account={account}
      perContributionDeductibilityModes={
        support.perContributionDeductibilityModes
      }
      readOnly={readOnly}
      taxExitModes={support.taxExitModes}
    />
  );
}

type AccountTaxAssumptionsFormProps = AccountTaxAssumptionsCardProps & {
  perContributionDeductibilityModes: readonly PortfolioPerContributionDeductibility[];
  taxExitModes: readonly PortfolioTaxExitMode[];
};

function AccountTaxAssumptionsForm({
  account,
  perContributionDeductibilityModes,
  readOnly,
  taxExitModes,
}: AccountTaxAssumptionsFormProps) {
  const taxExitModeId = useId();
  const perContributionDeductibilityId = useId();
  const [selectedTaxExitMode, setSelectedTaxExitMode] = useState(
    account.taxExitMode ?? '',
  );
  const [
    selectedPerContributionDeductibility,
    setSelectedPerContributionDeductibility,
  ] = useState(account.perContributionDeductibility ?? '');
  const [state, formAction, pending] = useActionState(
    updatePortfolioAccountTaxAssumptionsAction,
    INITIAL_TAX_ASSUMPTIONS_FORM_STATE,
  );

  useActionStateFeedback(state);

  return (
    <Card id="tax-assumptions" className="scroll-mt-24 px-6 py-6">
      <div className="space-y-5">
        <div className="space-y-2">
          <CardLabel>Fiscalité</CardLabel>
          <CardTitle size="lg">Hypothèses fiscales</CardTitle>
          <CardDescription>
            Ces paramètres décrivent le mode de sortie prévu pour les
            estimations fiscales du compte.
          </CardDescription>
        </div>

        <form action={formAction} className="grid gap-4 lg:grid-cols-2">
          <input type="hidden" name="accountId" value={account.id} />
          <input type="hidden" name="taxExitMode" value={selectedTaxExitMode} />
          <input
            type="hidden"
            name="perContributionDeductibility"
            value={selectedPerContributionDeductibility}
          />

          <TaxExitModeField
            disabled={pending || readOnly}
            error={state.taxExitModeError}
            id={taxExitModeId}
            modes={taxExitModes}
            onValueChange={setSelectedTaxExitMode}
            value={selectedTaxExitMode}
          />

          <PerContributionDeductibilityField
            disabled={pending || readOnly}
            error={state.perContributionDeductibilityError}
            id={perContributionDeductibilityId}
            modes={perContributionDeductibilityModes}
            onValueChange={setSelectedPerContributionDeductibility}
            value={selectedPerContributionDeductibility}
          />

          <div className="flex items-end lg:col-span-2">
            <Button type="submit" size="lg" disabled={pending || readOnly}>
              {pending ? <LoadingSpinner /> : null}
              Enregistrer
            </Button>
          </div>
        </form>
      </div>
    </Card>
  );
}

type TaxExitModeFieldProps = {
  disabled: boolean;
  error: string | null;
  id: string;
  modes: readonly PortfolioTaxExitMode[];
  onValueChange: (value: string) => void;
  value: string;
};

function TaxExitModeField({
  disabled,
  error,
  id,
  modes,
  onValueChange,
  value,
}: TaxExitModeFieldProps) {
  if (modes.length === 0) {
    return null;
  }

  return (
    <div className="space-y-2">
      <FormFieldLabel htmlFor={id} optional>
        Mode de sortie
      </FormFieldLabel>
      <Select
        value={value}
        onValueChange={(nextValue) => onValueChange(nextValue ?? '')}
      >
        <SelectTrigger
          id={id}
          aria-describedby={error ? `${id}-error` : undefined}
          aria-invalid={Boolean(error)}
          className="w-full border-border bg-muted px-3.5 text-white hover:bg-app-fill-hover"
          disabled={disabled}
          size="lg"
        >
          <SelectValue placeholder="Non renseigné">
            {getTaxExitModeLabel(value)}
          </SelectValue>
        </SelectTrigger>
        <SelectContent className="rounded-xl border-border bg-card text-white">
          <SelectItem value="" size="lg">
            Non renseigné
          </SelectItem>
          {modes.map((taxExitMode) => (
            <SelectItem key={taxExitMode} value={taxExitMode} size="lg">
              {PORTFOLIO_TAX_EXIT_MODE_LABELS[taxExitMode]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {error ? (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

type PerContributionDeductibilityFieldProps = {
  disabled: boolean;
  error: string | null;
  id: string;
  modes: readonly PortfolioPerContributionDeductibility[];
  onValueChange: (value: string) => void;
  value: string;
};

function PerContributionDeductibilityField({
  disabled,
  error,
  id,
  modes,
  onValueChange,
  value,
}: PerContributionDeductibilityFieldProps) {
  if (modes.length === 0) {
    return null;
  }

  return (
    <div className="space-y-2">
      <FormFieldLabel htmlFor={id} optional>
        Versements PER
      </FormFieldLabel>
      <Select
        value={value}
        onValueChange={(nextValue) => onValueChange(nextValue ?? '')}
      >
        <SelectTrigger
          id={id}
          aria-describedby={error ? `${id}-error` : undefined}
          aria-invalid={Boolean(error)}
          className="w-full border-border bg-muted px-3.5 text-white hover:bg-app-fill-hover"
          disabled={disabled}
          size="lg"
        >
          <SelectValue placeholder="Non renseigné">
            {getPerContributionDeductibilityLabel(value)}
          </SelectValue>
        </SelectTrigger>
        <SelectContent className="rounded-xl border-border bg-card text-white">
          <SelectItem value="" size="lg">
            Non renseigné
          </SelectItem>
          {modes.map((perContributionDeductibility) => (
            <SelectItem
              key={perContributionDeductibility}
              value={perContributionDeductibility}
              size="lg"
            >
              {
                PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITY_LABELS[
                  perContributionDeductibility
                ]
              }
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {error ? (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function getTaxExitModeLabel(value: string) {
  if (isTaxExitModeLabelKey(value)) {
    return PORTFOLIO_TAX_EXIT_MODE_LABELS[value];
  }

  return 'Non renseigné';
}

function getPerContributionDeductibilityLabel(value: string) {
  if (isPerContributionDeductibilityLabelKey(value)) {
    return PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITY_LABELS[value];
  }

  return 'Non renseigné';
}

function isTaxExitModeLabelKey(
  value: string,
): value is keyof typeof PORTFOLIO_TAX_EXIT_MODE_LABELS {
  return value in PORTFOLIO_TAX_EXIT_MODE_LABELS;
}

function isPerContributionDeductibilityLabelKey(
  value: string,
): value is keyof typeof PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITY_LABELS {
  return value in PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITY_LABELS;
}
