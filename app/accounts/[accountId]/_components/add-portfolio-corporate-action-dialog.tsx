'use client';

/** @fileoverview Accessible split and reverse-split creation dialog. */

import { useActionState, useEffect, useState } from 'react';
import { HelpCircle, Split } from 'lucide-react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { FormFieldLabel } from '@/components/ui/form-field-label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  DialogFormHeader,
  SecondaryDialogTrigger,
} from '@/components/ui/dialog-form';
import { StatusAlert } from '@/components/ui/status-alert';
import {
  PORTFOLIO_CORPORATE_ACTION_KINDS,
  PORTFOLIO_POSITION_ASSET_TYPES,
} from '@/lib/constants/portfolio';
import {
  calculatePortfolioCorporateActionQuantity,
  getPortfolioCorporateActionQuantityDifference,
} from '@/lib/portfolio/portfolio-corporate-action-math';
import type {
  PortfolioCorporateActionSummary,
  PortfolioAccountKind,
  PortfolioCorporateActionKind,
  PortfolioPositionAssetType,
  PortfolioPositionHoldingSummary,
  PortfolioTransactionKind,
} from '@/lib/types/portfolio';
import {
  createPortfolioCorporateActionAction,
  updatePortfolioCorporateActionAction,
  type PortfolioCorporateActionFormState,
} from '../_actions/corporate-action-actions';
import { useAccountDetailMutationDialog } from '../_hooks/use-account-detail-mutation-dialog';
import { PortfolioPositionComboboxField } from './portfolio-position-combobox-field';
import { formatQuantity } from './account-detail-formatters';
import { OperationKindField } from './portfolio-transaction-form-fields';
import { AccountDialogFormActions } from './account-detail-section-primitives';
import {
  getTodayDateInputValue,
  PortfolioDateField,
} from './portfolio-date-field';

const INITIAL_STATE: PortfolioCorporateActionFormState = {
  message: null,
  status: 'idle',
};

export function AddPortfolioCorporateActionDialog({
  action,
  accountId,
  accountKind,
  hideTrigger = false,
  initialKind,
  initialPositionId,
  onOpenChange,
  onTransactionKindSelected,
  open,
  positions,
  transactionLimitReached,
}: {
  action?: PortfolioCorporateActionSummary;
  accountId: string;
  accountKind: PortfolioAccountKind;
  hideTrigger?: boolean;
  initialKind?: PortfolioCorporateActionKind;
  initialPositionId?: string;
  onOpenChange?: (open: boolean) => void;
  onTransactionKindSelected?: (kind: PortfolioTransactionKind) => void;
  open?: boolean;
  positions: PortfolioPositionHoldingSummary[];
  transactionLimitReached: boolean;
}) {
  const initial = getInitialCorporateActionFormValues(action, {
    kind: initialKind,
    positionId: initialPositionId,
  });
  const eligiblePositions = positions.filter(
    (position) =>
      position.assetType === PORTFOLIO_POSITION_ASSET_TYPES.stock ||
      position.assetType === PORTFOLIO_POSITION_ASSET_TYPES.etf,
  );
  const { closeAndRefresh, dialogOpen, setDialogOpen } =
    useAccountDetailMutationDialog({ onOpenChange, open });
  const [state, formAction, pending] = useActionState(
    initial.formAction,
    INITIAL_STATE,
  );
  const [positionId, setPositionId] = useState(
    getInitialPositionId(initial.positionId, eligiblePositions),
  );
  const [numerator, setNumerator] = useState(initial.numerator);
  const [denominator, setDenominator] = useState(initial.denominator);
  const [kind, setKind] = useState(initial.kind);
  const [effectiveAt, setEffectiveAt] = useState(initial.effectiveAt ?? '');
  const [resultingQuantity, setResultingQuantity] = useState(
    initial.resultingQuantity,
  );
  const [hasCashInLieu, setHasCashInLieu] = useState(
    Boolean(initial.cashInLieuAmount),
  );
  const position = eligiblePositions.find((item) => item.id === positionId);
  const quantityBefore = getCorporateActionQuantityBefore({
    action,
    position,
    positionId,
  });
  const theoreticalQuantity = getTheoreticalQuantity(
    quantityBefore,
    numerator,
    denominator,
  );
  const ratioInputError = getRatioInputError(kind, numerator, denominator);
  const formStatus = getCorporateActionFormStatus(state);
  const quantityDifference = getQuantityDifference(
    theoreticalQuantity,
    resultingQuantity,
  );
  const missingFraction = getMissingFraction(quantityDifference);

  useEffect(() => {
    if (state.status === 'success' && dialogOpen) {
      closeAndRefresh();
    }
  }, [closeAndRefresh, dialogOpen, state.status]);

  return (
    <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
      {!hideTrigger ? (
        <SecondaryDialogTrigger className="w-full sm:w-auto">
          <Split aria-hidden="true" className="h-4 w-4" />
          {initial.triggerLabel}
        </SecondaryDialogTrigger>
      ) : null}
      <DialogContent>
        <DialogFormHeader
          label="Opération sur titres"
          title={getCorporateActionDialogTitle(action, kind, initial.title)}
          description="Enregistrez le changement du nombre d’actions ou de parts indiqué par votre courtier. Une éventuelle compensation en espèces se renseigne directement avec le regroupement."
        />
        {transactionLimitReached ? (
          <StatusAlert
            className="mt-6"
            variant="warning"
            title="Limite d’opérations atteinte"
            description="Cette opération utilise le même quota que les transactions."
          />
        ) : eligiblePositions.length === 0 ? (
          <StatusAlert
            className="mt-6"
            title="Aucune action ou ETF disponible"
            description="Créez d’abord une position Action ou ETF."
          />
        ) : (
          <form action={formAction} className="mt-6 space-y-5">
            <input name="accountId" type="hidden" value={accountId} />
            <input name="actionId" type="hidden" value={initial.actionId} />
            <CorporateActionKindField
              accountKind={accountKind}
              denominator={denominator}
              disabled={pending}
              fallbackKind={initial.kind}
              kind={kind}
              numerator={numerator}
              onKindChange={setKind}
              onNumeratorChange={setNumerator}
              onDenominatorChange={setDenominator}
              onTransactionKindSelected={onTransactionKindSelected}
              positionAssetType={getPositionAssetType(position)}
            />
            <PortfolioPositionComboboxField
              accountKind={accountKind}
              ariaLabel="Support concerné"
              id="corporate-position"
              label="Support concerné"
              positions={eligiblePositions}
              required
              selectedPositionId={positionId}
              onValueChange={setPositionId}
            />
            <div className="rounded-xl border border-border bg-muted/35 p-4">
              <div className="mb-4 flex items-start gap-2">
                <HelpCircle
                  aria-hidden="true"
                  className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground"
                />
                <div>
                  <p className="text-sm font-medium text-foreground">
                    Ratio annoncé par le courtier
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {getCorporateActionRatioExample(kind)} Ne saisissez pas le
                    nombre total de parts que vous détenez : Patriviz l’utilise
                    déjà automatiquement. Quantité actuellement détenue :{' '}
                    <strong className="font-medium text-foreground tabular-nums">
                      {formatOptionalQuantity(quantityBefore)}
                    </strong>
                    .
                  </p>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <FormFieldLabel htmlFor="ratio-denominator" required>
                    Anciennes parts dans le ratio
                  </FormFieldLabel>
                  <Input
                    id="ratio-denominator"
                    name="ratioDenominator"
                    inputMode="numeric"
                    min="1"
                    step="1"
                    required
                    value={denominator}
                    onChange={(event) => setDenominator(event.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <FormFieldLabel htmlFor="ratio-numerator" required>
                    Nouvelles parts dans le ratio
                  </FormFieldLabel>
                  <Input
                    id="ratio-numerator"
                    name="ratioNumerator"
                    inputMode="numeric"
                    min="1"
                    step="1"
                    required
                    value={numerator}
                    onChange={(event) => setNumerator(event.target.value)}
                  />
                </div>
              </div>
              {ratioInputError ? (
                <p className="mt-3 text-sm text-app-danger-text" role="alert">
                  {ratioInputError}
                </p>
              ) : null}
            </div>
            <PortfolioDateField
              ariaLabel="Date d’effet (requis)"
              disabled={pending}
              hiddenInputName="effectiveAt"
              label="Date d’effet"
              max={getTodayDateInputValue()}
              value={effectiveAt}
              onChange={setEffectiveAt}
            />
            <div
              className="grid grid-cols-2 gap-3 rounded-xl border border-border bg-muted/35 p-4"
              aria-live="polite"
            >
              <div>
                <p className="text-xs text-muted-foreground">Quantité avant</p>
                <p className="mt-1 font-medium tabular-nums">
                  {formatOptionalQuantity(quantityBefore)}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">
                  Quantité calculée après
                </p>
                <p className="mt-1 font-medium tabular-nums">
                  {ratioInputError
                    ? 'Ratio à corriger'
                    : formatOptionalQuantity(theoreticalQuantity)}
                </p>
              </div>
            </div>
            <ResultingQuantityField
              kind={kind}
              resultingQuantity={resultingQuantity}
              theoreticalQuantity={theoreticalQuantity}
              onChange={setResultingQuantity}
            />
            {kind === PORTFOLIO_CORPORATE_ACTION_KINDS.reverseSplit ? (
              <CashInLieuFields
                amount={initial.cashInLieuAmount}
                hasCashInLieu={hasCashInLieu}
                missingFraction={missingFraction}
                resultingQuantity={resultingQuantity}
                theoreticalQuantity={theoreticalQuantity}
                onCheckedChange={setHasCashInLieu}
              />
            ) : null}
            <details className="rounded-xl border border-border px-4 py-3">
              <summary className="cursor-pointer text-sm font-medium">
                Placement le même jour (avancé)
              </summary>
              <div className="mt-3 space-y-2">
                <FormFieldLabel htmlFor="intraday-order">
                  Position parmi les opérations de cette date
                </FormFieldLabel>
                <Select<string>
                  name="intradayOrder"
                  defaultValue={getIntradayPlacementValue(
                    initial.intradayOrder,
                  )}
                >
                  <SelectTrigger
                    id="intraday-order"
                    className="w-full"
                    size="lg"
                    aria-describedby="intraday-order-help"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {isCustomIntradayOrder(initial.intradayOrder) ? (
                      <SelectItem
                        value={String(initial.intradayOrder)}
                        size="lg"
                      >
                        Conserver la position actuelle
                      </SelectItem>
                    ) : null}
                    <SelectItem value="100000" size="lg">
                      Après les autres opérations du jour
                    </SelectItem>
                    <SelectItem value="0" size="lg">
                      Avant les autres opérations du jour
                    </SelectItem>
                  </SelectContent>
                </Select>
                <p
                  id="intraday-order-help"
                  className="text-xs text-muted-foreground"
                >
                  Le choix n’a d’effet que si un achat, une vente ou une autre
                  opération porte exactement la même date.
                </p>
              </div>
            </details>
            <div className="space-y-2">
              <FormFieldLabel htmlFor="corporate-description">
                Note
              </FormFieldLabel>
              <Input
                id="corporate-description"
                name="description"
                maxLength={240}
                defaultValue={initial.description}
              />
            </div>
            {state.message ? (
              <StatusAlert
                title={formStatus.title}
                description={state.message}
                variant={formStatus.variant}
              />
            ) : null}
            <AccountDialogFormActions
              onCancel={() => setDialogOpen(false)}
              pending={pending}
              pendingLabel="Enregistrement…"
              submitLabel="Enregistrer"
            />
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

function CorporateActionKindField({
  accountKind,
  denominator,
  disabled,
  fallbackKind,
  kind,
  numerator,
  onDenominatorChange,
  onKindChange,
  onNumeratorChange,
  onTransactionKindSelected,
  positionAssetType,
}: {
  accountKind: PortfolioAccountKind;
  denominator: string;
  disabled: boolean;
  fallbackKind: PortfolioCorporateActionKind;
  kind: PortfolioCorporateActionKind;
  numerator: string;
  onDenominatorChange: (value: string) => void;
  onKindChange: (kind: PortfolioCorporateActionKind) => void;
  onNumeratorChange: (value: string) => void;
  onTransactionKindSelected?:
    | ((kind: PortfolioTransactionKind) => void)
    | undefined;
  positionAssetType: PortfolioPositionAssetType | null;
}) {
  const selectCorporateActionKind = (
    nextKind: PortfolioCorporateActionKind,
  ) => {
    onKindChange(nextKind);
    updateDefaultRatioForKind({
      denominator,
      nextKind,
      numerator,
      setDenominator: onDenominatorChange,
      setNumerator: onNumeratorChange,
    });
  };

  return (
    <div className="space-y-2">
      <FormFieldLabel htmlFor="corporate-kind" required>
        Type d’opération
      </FormFieldLabel>
      <input type="hidden" name="kind" value={kind} />
      {onTransactionKindSelected ? (
        <OperationKindField
          accountKind={accountKind}
          corporateActionsEnabled
          disabled={disabled}
          id="corporate-kind"
          onCorporateActionKindChange={selectCorporateActionKind}
          onValueChange={(nextKind) => {
            if (nextKind) onTransactionKindSelected(nextKind);
          }}
          positionAssetType={positionAssetType}
          value={kind}
        />
      ) : (
        <Select
          value={kind}
          onValueChange={(value) =>
            selectCorporateActionKind(value ?? fallbackKind)
          }
        >
          <SelectTrigger id="corporate-kind" className="w-full" size="lg">
            <SelectValue>
              {kind === PORTFOLIO_CORPORATE_ACTION_KINDS.split
                ? 'Fractionnement'
                : 'Regroupement'}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem
              value={PORTFOLIO_CORPORATE_ACTION_KINDS.split}
              size="lg"
            >
              Fractionnement
            </SelectItem>
            <SelectItem
              value={PORTFOLIO_CORPORATE_ACTION_KINDS.reverseSplit}
              size="lg"
            >
              Regroupement
            </SelectItem>
          </SelectContent>
        </Select>
      )}
    </div>
  );
}

function getPositionHoldingValue(
  position: PortfolioPositionHoldingSummary | undefined,
) {
  return position ? position.holdingValue : undefined;
}

function getCorporateActionQuantityBefore({
  action,
  position,
  positionId,
}: {
  action: PortfolioCorporateActionSummary | undefined;
  position: PortfolioPositionHoldingSummary | undefined;
  positionId: string;
}) {
  if (action?.portfolioPositionId === positionId && action.quantityBefore) {
    return action.quantityBefore;
  }
  return getPositionHoldingValue(position);
}

function getMissingFraction(
  difference: ReturnType<typeof getQuantityDifference>,
) {
  return difference?.kind === 'MISSING' ? difference.quantity : null;
}

function getPositionAssetType(
  position: PortfolioPositionHoldingSummary | undefined,
) {
  return position ? position.assetType : null;
}

function getInitialPositionId(
  initialPositionId: string,
  positions: PortfolioPositionHoldingSummary[],
) {
  if (initialPositionId) return initialPositionId;
  return positions.length > 0 ? positions[0]!.id : '';
}

function getCorporateActionDialogTitle(
  action: PortfolioCorporateActionSummary | undefined,
  kind: PortfolioCorporateActionKind,
  editTitle: string,
) {
  if (action) return editTitle;
  return kind === PORTFOLIO_CORPORATE_ACTION_KINDS.reverseSplit
    ? 'Ajouter un regroupement'
    : 'Ajouter un fractionnement';
}

function getCorporateActionRatioExample(kind: PortfolioCorporateActionKind) {
  return kind === PORTFOLIO_CORPORATE_ACTION_KINDS.split
    ? 'Exemple : un fractionnement 2 pour 1 transforme 1 ancienne part en 2 nouvelles parts.'
    : 'Exemple : un regroupement 1 pour 10 transforme 10 anciennes parts en 1 nouvelle part.';
}

function getRatioInputError(
  kind: PortfolioCorporateActionKind,
  numerator: string,
  denominator: string,
) {
  const parsedNumerator = Number(numerator);
  const parsedDenominator = Number(denominator);
  if (
    !Number.isSafeInteger(parsedNumerator) ||
    !Number.isSafeInteger(parsedDenominator) ||
    parsedNumerator <= 0 ||
    parsedDenominator <= 0
  ) {
    return 'Le ratio doit contenir uniquement des nombres entiers positifs, par exemple 1 et 10.';
  }
  if (
    kind === PORTFOLIO_CORPORATE_ACTION_KINDS.reverseSplit &&
    parsedNumerator >= parsedDenominator
  ) {
    return 'Pour un regroupement, le premier nombre doit être inférieur au second, par exemple 1 pour 10.';
  }
  if (
    kind === PORTFOLIO_CORPORATE_ACTION_KINDS.split &&
    parsedNumerator <= parsedDenominator
  ) {
    return 'Pour un fractionnement, le premier nombre doit être supérieur au second, par exemple 2 pour 1.';
  }
  return null;
}

function getReportedQuantityHelp(kind: PortfolioCorporateActionKind) {
  if (kind !== PORTFOLIO_CORPORATE_ACTION_KINDS.reverseSplit) return null;
  return ' Si le courtier ne crédite pas la fraction restante, indiquez uniquement le nombre de parts réellement conservées.';
}

function ResultingQuantityField({
  kind,
  resultingQuantity,
  theoreticalQuantity,
  onChange,
}: {
  kind: PortfolioCorporateActionKind;
  resultingQuantity: string;
  theoreticalQuantity: string | null;
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-2">
      <FormFieldLabel htmlFor="resulting-quantity" optional>
        Quantité réellement créditée par le courtier
      </FormFieldLabel>
      <Input
        id="resulting-quantity"
        name="resultingQuantity"
        inputMode="decimal"
        value={resultingQuantity}
        onChange={(event) => onChange(event.target.value)}
        placeholder={formatOptionalQuantity(theoreticalQuantity)}
        aria-describedby="resulting-quantity-help"
      />
      <p id="resulting-quantity-help" className="text-xs text-muted-foreground">
        Laissez vide si votre courtier a crédité la quantité calculée ci-dessus.
        Renseignez uniquement la quantité visible sur votre relevé lorsqu’elle
        est différente.{getReportedQuantityHelp(kind)}
      </p>
    </div>
  );
}

function CashInLieuFields({
  amount,
  hasCashInLieu,
  missingFraction,
  resultingQuantity,
  theoreticalQuantity,
  onCheckedChange,
}: {
  amount: string;
  hasCashInLieu: boolean;
  missingFraction: string | null;
  resultingQuantity: string;
  theoreticalQuantity: string | null;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <section
      aria-labelledby="cash-in-lieu-title"
      className="space-y-4 rounded-xl border border-border bg-muted/35 p-4"
    >
      <h3 id="cash-in-lieu-title" className="text-sm font-semibold">
        Compensation de la fraction restante
      </h3>
      <div>
        <p className="font-medium">
          Votre courtier vous a-t-il versé une somme en espèces ?
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          {missingFraction
            ? `La différence de ${formatQuantity(missingFraction)} part peut avoir été remboursée en espèces.`
            : `Cochez cette option si votre courtier a vendu ou remboursé la fraction issue du regroupement. La quantité calculée est ${formatOptionalQuantity(theoreticalQuantity)}.`}
        </p>
      </div>
      <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border bg-card/70 p-3 transition-colors hover:bg-muted/70 dark:bg-muted/55 dark:hover:bg-muted/80">
        <Checkbox
          checked={hasCashInLieu}
          onCheckedChange={(checked) => onCheckedChange(checked === true)}
          aria-describedby="cash-in-lieu-choice-help"
          className="mt-0.5"
        />
        <span>
          <span className="block text-sm font-medium">
            J’ai reçu une compensation en espèces (soulte)
          </span>
          <span
            id="cash-in-lieu-choice-help"
            className="mt-1 block text-xs text-muted-foreground"
          >
            Cochez si un montant apparaît sur votre relevé pour la fraction non
            conservée.
          </span>
        </span>
      </label>
      {hasCashInLieu ? (
        <div className="space-y-4 border-l-2 border-accent pl-4">
          <p className="text-sm text-muted-foreground">
            1. Dans « Quantité réellement créditée », indiquez le nombre de
            parts conservées après le regroupement. 2. Saisissez ci-dessous le
            montant net reçu pour la fraction restante.
          </p>
          {!resultingQuantity ? (
            <StatusAlert
              title="Quantité conservée à renseigner"
              description="Indiquez la quantité réellement créditée par le courtier dans le champ situé juste au-dessus. Elle doit être inférieure à la quantité calculée."
              variant="warning"
            />
          ) : null}
          {missingFraction ? (
            <dl className="grid gap-2 rounded-lg border border-border bg-card/70 p-3 text-sm dark:bg-muted/55">
              <CorporateActionQuantitySummaryRow
                label="Quantité calculée après regroupement"
                value={formatOptionalQuantity(theoreticalQuantity)}
              />
              <CorporateActionQuantitySummaryRow
                label="Quantité conservée"
                value={formatQuantity(resultingQuantity)}
              />
              <CorporateActionQuantitySummaryRow
                emphasized
                label="Fraction compensée par la soulte"
                value={`${formatQuantity(missingFraction)} part`}
              />
            </dl>
          ) : null}
          <div className="space-y-2">
            <FormFieldLabel htmlFor="cash-in-lieu-amount" required>
              Montant net reçu
            </FormFieldLabel>
            <div className="relative">
              <Input
                id="cash-in-lieu-amount"
                name="cashInLieuAmount"
                inputMode="decimal"
                required
                defaultValue={amount}
                aria-describedby="cash-in-lieu-amount-help"
                className="pr-12"
              />
              <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-sm text-muted-foreground">
                €
              </span>
            </div>
            <p
              id="cash-in-lieu-amount-help"
              className="text-xs text-muted-foreground"
            >
              Saisissez le montant effectivement versé par le courtier. Ne créez
              pas une vente séparée pour cette fraction.
            </p>
          </div>
        </div>
      ) : null}
    </section>
  );
}

function CorporateActionQuantitySummaryRow({
  emphasized = false,
  label,
  value,
}: {
  emphasized?: boolean;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className={emphasized ? 'font-medium' : 'text-muted-foreground'}>
        {label}
      </dt>
      <dd className="shrink-0 font-medium tabular-nums">{value}</dd>
    </div>
  );
}

function getCorporateActionFormStatus(
  state: PortfolioCorporateActionFormState,
) {
  if (state.status === 'error') {
    return { title: 'Opération impossible', variant: 'error' as const };
  }
  return { title: 'Opération enregistrée', variant: 'success' as const };
}

function getInitialCorporateActionFormValues(
  action: PortfolioCorporateActionSummary | undefined,
  overrides: {
    kind?: PortfolioCorporateActionKind | undefined;
    positionId?: string | undefined;
  } = {},
) {
  if (!action) {
    const kind = overrides.kind ?? PORTFOLIO_CORPORATE_ACTION_KINDS.split;
    const isReverseSplit =
      kind === PORTFOLIO_CORPORATE_ACTION_KINDS.reverseSplit;
    return {
      actionId: '',
      cashInLieuAmount: '',
      denominator: isReverseSplit ? '10' : '1',
      description: '',
      effectiveAt: undefined,
      formAction: createPortfolioCorporateActionAction,
      intradayOrder: 100_000,
      kind,
      numerator: isReverseSplit ? '1' : '2',
      positionId: overrides.positionId ?? '',
      resultingQuantity: '',
      title: isReverseSplit
        ? 'Ajouter un regroupement'
        : 'Ajouter un fractionnement',
      triggerLabel: 'Fractionnement',
    };
  }
  return {
    actionId: action.id,
    cashInLieuAmount: action.cashInLieuAmount ?? '',
    denominator: String(action.ratioDenominator),
    description: action.description ?? '',
    effectiveAt: action.effectiveAt.toISOString().slice(0, 10),
    formAction: updatePortfolioCorporateActionAction,
    intradayOrder: action.intradayOrder,
    kind: action.kind,
    numerator: String(action.ratioNumerator),
    positionId: action.portfolioPositionId,
    resultingQuantity:
      action.resultingQuantitySource === 'REPORTED'
        ? action.resultingQuantity
        : '',
    title: 'Modifier l’opération sur titres',
    triggerLabel: 'Modifier',
  };
}

function formatOptionalQuantity(quantity: string | null | undefined) {
  return quantity ? formatQuantity(quantity) : '—';
}

function getIntradayPlacementValue(intradayOrder: number) {
  return String(intradayOrder);
}

function isCustomIntradayOrder(intradayOrder: number) {
  return intradayOrder !== 0 && intradayOrder !== 100_000;
}

function updateDefaultRatioForKind({
  denominator,
  nextKind,
  numerator,
  setDenominator,
  setNumerator,
}: {
  denominator: string;
  nextKind: PortfolioCorporateActionKind;
  numerator: string;
  setDenominator: (value: string) => void;
  setNumerator: (value: string) => void;
}) {
  if (
    nextKind === PORTFOLIO_CORPORATE_ACTION_KINDS.reverseSplit &&
    numerator === '2' &&
    denominator === '1'
  ) {
    setNumerator('1');
    setDenominator('10');
    return;
  }

  if (
    nextKind === PORTFOLIO_CORPORATE_ACTION_KINDS.split &&
    numerator === '1' &&
    denominator === '10'
  ) {
    setNumerator('2');
    setDenominator('1');
  }
}

function getTheoreticalQuantity(
  quantity: string | undefined,
  numerator: string,
  denominator: string,
) {
  const parsedNumerator = Number(numerator);
  const parsedDenominator = Number(denominator);
  if (
    !quantity ||
    !Number.isSafeInteger(parsedNumerator) ||
    !Number.isSafeInteger(parsedDenominator) ||
    parsedNumerator <= 0 ||
    parsedDenominator <= 0
  ) {
    return null;
  }
  try {
    return calculatePortfolioCorporateActionQuantity(
      quantity,
      parsedNumerator,
      parsedDenominator,
    );
  } catch {
    return null;
  }
}

function getQuantityDifference(
  theoreticalQuantity: string | null,
  resultingQuantity: string,
) {
  if (
    !theoreticalQuantity ||
    !/^\d{1,12}(?:[.,]\d{1,8})?$/.test(resultingQuantity)
  ) {
    return null;
  }
  try {
    return getPortfolioCorporateActionQuantityDifference(
      theoreticalQuantity,
      resultingQuantity.replace(',', '.'),
    );
  } catch {
    return null;
  }
}
