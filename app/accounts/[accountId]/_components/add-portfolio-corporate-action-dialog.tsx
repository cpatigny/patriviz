'use client';

/** @fileoverview Accessible split and reverse-split creation dialog. */

import { useActionState, useEffect, useState } from 'react';
import { Split } from 'lucide-react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FormFieldLabel } from '@/components/ui/form-field-label';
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
  PortfolioPositionHoldingSummary,
} from '@/lib/types/portfolio';
import {
  createPortfolioCorporateActionAction,
  updatePortfolioCorporateActionAction,
  type PortfolioCorporateActionFormState,
} from '../_actions/corporate-action-actions';
import { useAccountDetailMutationDialog } from '../_hooks/use-account-detail-mutation-dialog';

const INITIAL_STATE: PortfolioCorporateActionFormState = {
  message: null,
  status: 'idle',
};

export function AddPortfolioCorporateActionDialog({
  action,
  accountId,
  positions,
  transactionLimitReached,
}: {
  action?: PortfolioCorporateActionSummary;
  accountId: string;
  positions: PortfolioPositionHoldingSummary[];
  transactionLimitReached: boolean;
}) {
  const initial = getInitialCorporateActionFormValues(action);
  const eligiblePositions = positions.filter(
    (position) =>
      position.assetType === PORTFOLIO_POSITION_ASSET_TYPES.stock ||
      position.assetType === PORTFOLIO_POSITION_ASSET_TYPES.etf,
  );
  const { closeAndRefresh, dialogOpen, setDialogOpen } =
    useAccountDetailMutationDialog();
  const [state, formAction, pending] = useActionState(
    initial.formAction,
    INITIAL_STATE,
  );
  const [positionId, setPositionId] = useState(
    initial.positionId || eligiblePositions[0]?.id || '',
  );
  const [numerator, setNumerator] = useState(initial.numerator);
  const [denominator, setDenominator] = useState(initial.denominator);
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
      <SecondaryDialogTrigger className="w-full sm:w-auto">
        <Split aria-hidden="true" className="h-4 w-4" />
        {initial.triggerLabel}
      </SecondaryDialogTrigger>
      <DialogContent>
        <DialogFormHeader
          label="Opération sur titres"
          title={initial.title}
          description="Enregistrez une modification du nombre d’actions ou de parts sans créer de flux monétaire. La convention est : quantité après = quantité avant × numérateur / dénominateur."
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
            <div className="space-y-2">
              <FormFieldLabel htmlFor="corporate-position">
                Position
              </FormFieldLabel>
              <select
                autoFocus
                className="border-input bg-background focus-visible:ring-ring w-full rounded-lg border px-3 py-2 text-sm focus-visible:ring-2 focus-visible:outline-none"
                id="corporate-position"
                name="positionId"
                value={positionId}
                onChange={(event) => setPositionId(event.target.value)}
              >
                {eligiblePositions.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                    {item.symbol ? ` (${item.symbol})` : ''}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <FormFieldLabel htmlFor="corporate-kind">Type</FormFieldLabel>
              <select
                className="border-input bg-background focus-visible:ring-ring w-full rounded-lg border px-3 py-2 text-sm focus-visible:ring-2 focus-visible:outline-none"
                defaultValue={initial.kind}
                id="corporate-kind"
                name="kind"
              >
                <option value={PORTFOLIO_CORPORATE_ACTION_KINDS.split}>
                  Fractionnement
                </option>
                <option value={PORTFOLIO_CORPORATE_ACTION_KINDS.reverseSplit}>
                  Regroupement
                </option>
              </select>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <FormFieldLabel htmlFor="ratio-numerator">
                  Numérateur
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
                  Dénominateur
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
              <div className="space-y-2">
                <FormFieldLabel htmlFor="intraday-order">
                  Ordre dans la journée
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
                  className="text-muted-foreground text-xs"
                >
                  0 place l’événement en premier. Les autres événements sont
                  décalés automatiquement.
                </p>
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
                  Quantité indiquée sur le relevé
                </FormFieldLabel>
                <Input
                  id="resulting-quantity"
                  name="resultingQuantity"
                  inputMode="decimal"
                  defaultValue={initial.resultingQuantity}
                  placeholder={theoreticalQuantity ?? 'Facultatif'}
                />
              </div>
            </div>
            <p className="text-muted-foreground text-sm" aria-live="polite">
              Quantité avant : {getPositionHoldingValue(position) || '—'} ·
              Quantité calculée : {theoreticalQuantity || '—'}. Laissez le champ
              vide pour utiliser la quantité calculée.
            </p>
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
) {
  if (!action) {
    return {
      actionId: '',
      denominator: '1',
      description: '',
      effectiveAt: undefined,
      formAction: createPortfolioCorporateActionAction,
      intradayOrder: 100_000,
      kind: PORTFOLIO_CORPORATE_ACTION_KINDS.split,
      numerator: '2',
      positionId: '',
      resultingQuantity: '',
      title: 'Fractionnement ou regroupement',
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
