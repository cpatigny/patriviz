'use client';

/** @fileoverview Accessible split and reverse-split creation dialog. */

import { useActionState, useEffect, useState } from 'react';
import { HelpCircle, Split } from 'lucide-react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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
import { calculatePortfolioCorporateActionQuantity } from '@/lib/portfolio/portfolio-corporate-action-math';
import type {
  PortfolioCorporateActionSummary,
  PortfolioAccountKind,
  PortfolioCorporateActionKind,
  PortfolioPositionHoldingSummary,
} from '@/lib/types/portfolio';
import {
  createPortfolioCorporateActionAction,
  updatePortfolioCorporateActionAction,
  type PortfolioCorporateActionFormState,
} from '../_actions/corporate-action-actions';
import { useAccountDetailMutationDialog } from '../_hooks/use-account-detail-mutation-dialog';
import { PortfolioPositionComboboxField } from './portfolio-position-combobox-field';
import { formatQuantity } from './account-detail-formatters';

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
    initial.positionId || eligiblePositions[0]?.id || '',
  );
  const [numerator, setNumerator] = useState(initial.numerator);
  const [denominator, setDenominator] = useState(initial.denominator);
  const [kind, setKind] = useState(initial.kind);
  const position = eligiblePositions.find((item) => item.id === positionId);
  const theoreticalQuantity = getTheoreticalQuantity(
    getPositionHoldingValue(position),
    numerator,
    denominator,
  );
  const formStatus = getCorporateActionFormStatus(state);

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
          title={initial.title}
          description="Enregistrez le changement du nombre d’actions ou de parts indiqué par votre courtier. Cette opération ne crée aucun mouvement d’argent."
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
            <div className="space-y-2">
              <FormFieldLabel htmlFor="corporate-kind">Type</FormFieldLabel>
              <input type="hidden" name="kind" value={kind} />
              <Select
                value={kind}
                onValueChange={(value) => {
                  const nextKind = value ?? initial.kind;
                  setKind(nextKind);
                  if (
                    nextKind ===
                      PORTFOLIO_CORPORATE_ACTION_KINDS.reverseSplit &&
                    numerator === '2' &&
                    denominator === '1'
                  ) {
                    setNumerator('1');
                    setDenominator('10');
                  } else if (
                    nextKind === PORTFOLIO_CORPORATE_ACTION_KINDS.split &&
                    numerator === '1' &&
                    denominator === '10'
                  ) {
                    setNumerator('2');
                    setDenominator('1');
                  }
                }}
              >
                <SelectTrigger id="corporate-kind" className="w-full" size="lg">
                  <SelectValue />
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
            </div>
            <div className="rounded-xl border border-border bg-muted/35 p-4">
              <div className="mb-3 flex items-start gap-2">
                <HelpCircle
                  aria-hidden="true"
                  className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground"
                />
                <p className="text-sm text-muted-foreground">
                  {kind === PORTFOLIO_CORPORATE_ACTION_KINDS.split
                    ? 'Exemple : un fractionnement 2 pour 1 transforme 1 ancienne part en 2 nouvelles parts.'
                    : 'Exemple : un regroupement 1 pour 10 transforme 10 anciennes parts en 1 nouvelle part.'}
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <FormFieldLabel htmlFor="ratio-numerator">
                    Nouvelles parts reçues
                  </FormFieldLabel>
                  <Input
                    id="ratio-numerator"
                    name="ratioNumerator"
                    inputMode="numeric"
                    required
                    value={numerator}
                    onChange={(event) => setNumerator(event.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <FormFieldLabel htmlFor="ratio-denominator">
                    Anciennes parts échangées
                  </FormFieldLabel>
                  <Input
                    id="ratio-denominator"
                    name="ratioDenominator"
                    inputMode="numeric"
                    required
                    value={denominator}
                    onChange={(event) => setDenominator(event.target.value)}
                  />
                </div>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <FormFieldLabel htmlFor="corporate-date">
                  Date d’effet
                </FormFieldLabel>
                <Input
                  id="corporate-date"
                  name="effectiveAt"
                  type="date"
                  required
                  defaultValue={initial.effectiveAt}
                />
              </div>
              <div className="space-y-2">
                <FormFieldLabel htmlFor="resulting-quantity">
                  Quantité finale selon le courtier (facultatif)
                </FormFieldLabel>
                <Input
                  id="resulting-quantity"
                  name="resultingQuantity"
                  inputMode="decimal"
                  defaultValue={initial.resultingQuantity}
                  placeholder={formatOptionalQuantity(theoreticalQuantity)}
                  aria-describedby="resulting-quantity-help"
                />
                <p
                  id="resulting-quantity-help"
                  className="text-xs text-muted-foreground"
                >
                  Laissez vide pour utiliser la quantité calculée. Renseignez-la
                  seulement si votre relevé affiche une quantité différente.
                </p>
              </div>
            </div>
            <div
              className="grid grid-cols-2 gap-3 rounded-xl border border-border bg-muted/35 p-4"
              aria-live="polite"
            >
              <div>
                <p className="text-xs text-muted-foreground">Quantité avant</p>
                <p className="mt-1 font-medium tabular-nums">
                  {formatOptionalQuantity(getPositionHoldingValue(position))}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">
                  Quantité calculée après
                </p>
                <p className="mt-1 font-medium tabular-nums">
                  {formatOptionalQuantity(theoreticalQuantity)}
                </p>
              </div>
            </div>
            <details className="rounded-xl border border-border px-4 py-3">
              <summary className="cursor-pointer text-sm font-medium">
                Placement le même jour (avancé)
              </summary>
              <div className="mt-3 space-y-2">
                <FormFieldLabel htmlFor="intraday-order">
                  Priorité d’exécution
                </FormFieldLabel>
                <Input
                  id="intraday-order"
                  name="intradayOrder"
                  type="number"
                  min="0"
                  defaultValue={initial.intradayOrder}
                  aria-describedby="intraday-order-help"
                />
                <p
                  id="intraday-order-help"
                  className="text-xs text-muted-foreground"
                >
                  À modifier uniquement si d’autres opérations ont la même date.
                  Une valeur plus basse place cette opération plus tôt dans la
                  journée.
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
            <div className="flex justify-end gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                Annuler
              </Button>
              <Button type="submit" disabled={pending}>
                {pending ? 'Enregistrement…' : 'Enregistrer'}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

function getPositionHoldingValue(
  position: PortfolioPositionHoldingSummary | undefined,
) {
  return position ? position.holdingValue : undefined;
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
