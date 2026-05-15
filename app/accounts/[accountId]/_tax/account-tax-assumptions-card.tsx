'use client';

import { useActionState, useId, useState, type ReactNode } from 'react';
import { Save } from 'lucide-react';

import { ActionButton } from '@/components/ui/action';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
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
import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_PER_ANNUITY_TYPE_LABELS,
  PORTFOLIO_PER_ANNUITY_TYPES,
  PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES,
  PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITY_LABELS,
  PORTFOLIO_TAX_EXIT_MODES,
  PORTFOLIO_TAX_EXIT_MODE_LABELS,
} from '@/lib/constants/portfolio';
import {
  getPortfolioAccountTaxAssumptionSupport,
  supportsPortfolioAccountTaxAssumptions,
} from '@/lib/portfolio/tax/shared/portfolio-tax-assumptions';
import type {
  PortfolioAccountSummary,
  PortfolioPerAnnuityType,
  PortfolioPerContributionDeductibility,
  PortfolioTaxExitMode,
} from '@/lib/types/portfolio';
import { useActionStateFeedback } from '@/lib/hooks/use-action-state-feedback';

import {
  updatePortfolioAccountTaxAssumptionsAction,
  type PortfolioAccountTaxAssumptionsFormState,
} from '../../actions';

const INITIAL_TAX_ASSUMPTIONS_FORM_STATE: PortfolioAccountTaxAssumptionsFormState =
  {
    message: null,
    perAnnuityStartAgeError: null,
    perAnnuityTypeError: null,
    perContributionDeductibilityError: null,
    perDeductedContributionShareError: null,
    status: 'idle',
    taxExitModeError: null,
  };

type AccountTaxAssumptionsCardProps = {
  account: Pick<
    PortfolioAccountSummary,
    | 'id'
    | 'kind'
    | 'perAnnuityStartAge'
    | 'perAnnuityType'
    | 'perContributionDeductibility'
    | 'perDeductedContributionShareBps'
    | 'taxExitMode'
  >;
  embedded?: boolean;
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
  embedded = false,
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
      embedded={embedded}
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
  embedded = false,
  perContributionDeductibilityModes,
  readOnly,
  taxExitModes,
}: AccountTaxAssumptionsFormProps) {
  const taxExitModeId = useId();
  const perContributionDeductibilityId = useId();
  const perDeductedContributionShareId = useId();
  const perAnnuityTypeId = useId();
  const perAnnuityStartAgeId = useId();
  const [selectedTaxExitMode, setSelectedTaxExitMode] = useState(
    account.taxExitMode ?? '',
  );
  const [selectedPerAnnuityType, setSelectedPerAnnuityType] = useState(
    account.perAnnuityType ?? '',
  );
  const [perAnnuityStartAge, setPerAnnuityStartAge] = useState(
    account.perAnnuityStartAge?.toString() ?? '',
  );
  const [
    selectedPerContributionDeductibility,
    setSelectedPerContributionDeductibility,
  ] = useState(account.perContributionDeductibility ?? '');
  const [perDeductedContributionShare, setPerDeductedContributionShare] =
    useState(() => getInitialPerDeductedContributionShare(account));
  const [state, formAction, pending] = useActionState(
    updatePortfolioAccountTaxAssumptionsAction,
    INITIAL_TAX_ASSUMPTIONS_FORM_STATE,
  );
  const disabled = pending || readOnly;

  useActionStateFeedback(state);

  const content = (
    <div className="space-y-5">
      <AccountTaxAssumptionsHeader embedded={embedded} />
      <form action={formAction} className="grid gap-4 lg:grid-cols-2">
        <input type="hidden" name="accountId" value={account.id} />
        <input type="hidden" name="taxExitMode" value={selectedTaxExitMode} />
        <input
          type="hidden"
          name="perAnnuityType"
          value={selectedPerAnnuityType}
        />
        <input
          type="hidden"
          name="perAnnuityStartAge"
          value={perAnnuityStartAge}
        />
        <input
          type="hidden"
          name="perContributionDeductibility"
          value={selectedPerContributionDeductibility}
        />
        <input
          type="hidden"
          name="perDeductedContributionShare"
          value={perDeductedContributionShare}
        />

        <TaxExitModeField
          disabled={disabled}
          error={state.taxExitModeError}
          id={taxExitModeId}
          modes={taxExitModes}
          onValueChange={setSelectedTaxExitMode}
          value={selectedTaxExitMode}
        />

        <PerContributionDeductibilityField
          disabled={disabled}
          error={state.perContributionDeductibilityError}
          id={perContributionDeductibilityId}
          modes={perContributionDeductibilityModes}
          onValueChange={setSelectedPerContributionDeductibility}
          value={selectedPerContributionDeductibility}
        />

        <PerDeductedContributionShareField
          disabled={disabled}
          error={state.perDeductedContributionShareError ?? null}
          id={perDeductedContributionShareId}
          onValueChange={setPerDeductedContributionShare}
          selectedPerContributionDeductibility={
            selectedPerContributionDeductibility
          }
          value={perDeductedContributionShare}
        />

        <PerAnnuityAssumptionFields
          accountKind={account.kind}
          disabled={disabled}
          perAnnuityStartAge={perAnnuityStartAge}
          perAnnuityStartAgeError={state.perAnnuityStartAgeError ?? null}
          perAnnuityStartAgeId={perAnnuityStartAgeId}
          perAnnuityType={selectedPerAnnuityType}
          perAnnuityTypeError={state.perAnnuityTypeError ?? null}
          perAnnuityTypeId={perAnnuityTypeId}
          selectedTaxExitMode={selectedTaxExitMode}
          setPerAnnuityStartAge={setPerAnnuityStartAge}
          setPerAnnuityType={setSelectedPerAnnuityType}
        />

        <div className="flex items-end lg:col-span-2">
          <TaxAssumptionsSubmitButton disabled={disabled} pending={pending} />
        </div>
      </form>
    </div>
  );

  return (
    <AccountTaxAssumptionsShell embedded={embedded}>
      {content}
    </AccountTaxAssumptionsShell>
  );
}

function AccountTaxAssumptionsShell({
  children,
  embedded,
}: {
  children: ReactNode;
  embedded: boolean;
}) {
  return (
    <>
      {embedded ? (
        <section id="tax-assumptions" className="scroll-mt-24">
          {children}
        </section>
      ) : (
        <Card id="tax-assumptions" className="scroll-mt-24 px-6 py-6">
          {children}
        </Card>
      )}
    </>
  );
}

function TaxAssumptionsSubmitButton({
  disabled,
  pending,
}: {
  disabled: boolean;
  pending: boolean;
}) {
  return (
    <ActionButton
      type="submit"
      variant="primary"
      disabled={disabled}
      iconStart={
        pending ? (
          <LoadingSpinner />
        ) : (
          <Save aria-hidden="true" className="h-4 w-4" />
        )
      }
    >
      Enregistrer
    </ActionButton>
  );
}

function AccountTaxAssumptionsHeader({ embedded }: { embedded: boolean }) {
  return (
    <div className="space-y-2">
      {embedded ? null : <CardLabel>Fiscalité</CardLabel>}
      {embedded ? (
        <h3 className="text-lg font-semibold tracking-tight text-white">
          Paramètres fiscaux du compte
        </h3>
      ) : (
        <CardTitle size="lg">Paramètres fiscaux du compte</CardTitle>
      )}
      <CardDescription>
        Ces paramètres décrivent le mode de sortie prévu pour les estimations
        fiscales du compte.
      </CardDescription>
    </div>
  );
}

function PerAnnuityAssumptionFields({
  accountKind,
  disabled,
  perAnnuityStartAge,
  perAnnuityStartAgeError,
  perAnnuityStartAgeId,
  perAnnuityType,
  perAnnuityTypeError,
  perAnnuityTypeId,
  selectedTaxExitMode,
  setPerAnnuityStartAge,
  setPerAnnuityType,
}: {
  accountKind: PortfolioAccountSummary['kind'];
  disabled: boolean;
  perAnnuityStartAge: string;
  perAnnuityStartAgeError: string | null;
  perAnnuityStartAgeId: string;
  perAnnuityType: string;
  perAnnuityTypeError: string | null;
  perAnnuityTypeId: string;
  selectedTaxExitMode: string;
  setPerAnnuityStartAge: (value: string) => void;
  setPerAnnuityType: (value: string) => void;
}) {
  if (
    accountKind !== PORTFOLIO_ACCOUNT_KINDS.per ||
    selectedTaxExitMode !== PORTFOLIO_TAX_EXIT_MODES.annuity
  ) {
    return null;
  }

  return (
    <>
      <PerAnnuityTypeField
        disabled={disabled}
        error={perAnnuityTypeError}
        id={perAnnuityTypeId}
        onValueChange={setPerAnnuityType}
        value={perAnnuityType}
      />

      <PerAnnuityStartAgeField
        disabled={disabled}
        error={perAnnuityStartAgeError}
        id={perAnnuityStartAgeId}
        onValueChange={setPerAnnuityStartAge}
        value={perAnnuityStartAge}
      />
    </>
  );
}

function PerDeductedContributionShareField({
  disabled,
  error,
  id,
  onValueChange,
  selectedPerContributionDeductibility,
  value,
}: {
  disabled: boolean;
  error: string | null;
  id: string;
  onValueChange: (value: string) => void;
  selectedPerContributionDeductibility: string;
  value: string;
}) {
  if (
    selectedPerContributionDeductibility !==
    PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.mixedOrUnknown
  ) {
    return null;
  }

  return (
    <div className="space-y-2">
      <FormFieldLabel htmlFor={id} optional>
        Part des versements déduits
      </FormFieldLabel>
      <Input
        id={id}
        name="perDeductedContributionShareInput"
        inputMode="decimal"
        min={0}
        max={100}
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        aria-describedby={error ? `${id}-error` : `${id}-help`}
        aria-invalid={Boolean(error)}
        disabled={disabled}
        placeholder="Ex. 60"
      />
      <p id={`${id}-help`} className="text-sm text-muted-foreground">
        Pourcentage des versements PER qui ont été déduits du revenu imposable.
      </p>
      {error ? (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

type PerAnnuityTypeFieldProps = {
  disabled: boolean;
  error: string | null;
  id: string;
  onValueChange: (value: string) => void;
  value: string;
};

function PerAnnuityTypeField({
  disabled,
  error,
  id,
  onValueChange,
  value,
}: PerAnnuityTypeFieldProps) {
  return (
    <div className="space-y-2">
      <FormFieldLabel htmlFor={id} optional>
        Type de rente PER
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
            {getPerAnnuityTypeLabel(value)}
          </SelectValue>
        </SelectTrigger>
        <SelectContent className="rounded-xl border-border bg-card text-white">
          <SelectItem value="" size="lg">
            Non renseigné
          </SelectItem>
          <SelectItem value={PORTFOLIO_PER_ANNUITY_TYPES.lifeAnnuity} size="lg">
            {
              PORTFOLIO_PER_ANNUITY_TYPE_LABELS[
                PORTFOLIO_PER_ANNUITY_TYPES.lifeAnnuity
              ]
            }
          </SelectItem>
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

type PerAnnuityStartAgeFieldProps = {
  disabled: boolean;
  error: string | null;
  id: string;
  onValueChange: (value: string) => void;
  value: string;
};

function PerAnnuityStartAgeField({
  disabled,
  error,
  id,
  onValueChange,
  value,
}: PerAnnuityStartAgeFieldProps) {
  return (
    <div className="space-y-2">
      <FormFieldLabel htmlFor={id} optional>
        Age au premier versement
      </FormFieldLabel>
      <Input
        id={id}
        name="perAnnuityStartAgeInput"
        inputMode="numeric"
        min={18}
        max={120}
        pattern="[0-9]*"
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        aria-describedby={error ? `${id}-error` : `${id}-help`}
        aria-invalid={Boolean(error)}
        disabled={disabled}
        placeholder="Ex. 64"
      />
      <p id={`${id}-help`} className="text-sm text-muted-foreground">
        Utilisé pour déterminer la fraction imposable d’une rente viagère.
      </p>
      {error ? (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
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

function getPerAnnuityTypeLabel(value: string) {
  if (isPerAnnuityTypeLabelKey(value)) {
    return PORTFOLIO_PER_ANNUITY_TYPE_LABELS[value];
  }

  return 'Non renseigné';
}

function formatBasisPointsAsPercent(value: number) {
  return Number.isInteger(value / 100)
    ? String(value / 100)
    : String(value / 100).replace('.', ',');
}

function getInitialPerDeductedContributionShare(
  account: Pick<PortfolioAccountSummary, 'perDeductedContributionShareBps'>,
) {
  if (
    account.perDeductedContributionShareBps === null ||
    account.perDeductedContributionShareBps === undefined
  ) {
    return '';
  }

  return formatBasisPointsAsPercent(account.perDeductedContributionShareBps);
}

function isPerAnnuityTypeLabelKey(
  value: string,
): value is PortfolioPerAnnuityType {
  return value in PORTFOLIO_PER_ANNUITY_TYPE_LABELS;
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
