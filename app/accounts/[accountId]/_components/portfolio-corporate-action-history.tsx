'use client';

/** @fileoverview Corporate-action rows displayed in the operation timeline. */

import { useActionState } from 'react';
import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { StatusAlert } from '@/components/ui/status-alert';
import {
  PORTFOLIO_CORPORATE_ACTION_KIND_LABELS,
  PORTFOLIO_CORPORATE_ACTION_QUANTITY_SOURCES,
} from '@/lib/constants/portfolio';
import type {
  PortfolioAccountKind,
  PortfolioCorporateActionSummary,
  PortfolioPositionHoldingSummary,
} from '@/lib/types/portfolio';
import {
  deletePortfolioCorporateActionAction,
  type PortfolioCorporateActionFormState,
} from '../_actions/corporate-action-actions';
import { formatDate, formatQuantity } from './account-detail-formatters';
import { AddPortfolioCorporateActionDialog } from './add-portfolio-corporate-action-dialog';

const INITIAL_STATE: PortfolioCorporateActionFormState = {
  message: null,
  status: 'idle',
};

export function PortfolioCorporateActionHistory({
  accountId,
  accountKind,
  actions,
  readOnly,
  positions = [],
}: {
  accountId: string;
  accountKind: PortfolioAccountKind;
  actions: PortfolioCorporateActionSummary[];
  readOnly: boolean;
  positions?: PortfolioPositionHoldingSummary[];
}) {
  if (actions.length === 0) return null;

  return (
    <section aria-labelledby="corporate-actions-heading" className="space-y-3">
      <div>
        <h3 id="corporate-actions-heading" className="text-sm font-semibold">
          Fractionnements et regroupements
        </h3>
        <p className="text-muted-foreground text-sm">
          Ces événements font partie du registre mais ne créent aucun flux
          monétaire.
        </p>
      </div>
      <div className="divide-border divide-y rounded-xl border">
        {actions.map((action) => (
          <CorporateActionRow
            key={action.id}
            accountId={accountId}
            accountKind={accountKind}
            action={action}
            readOnly={readOnly}
            positions={positions}
          />
        ))}
      </div>
    </section>
  );
}

function CorporateActionRow({
  accountId,
  accountKind,
  action,
  readOnly,
  positions,
}: {
  accountId: string;
  accountKind: PortfolioAccountKind;
  action: PortfolioCorporateActionSummary;
  readOnly: boolean;
  positions: PortfolioPositionHoldingSummary[];
}) {
  const [state, formAction, pending] = useActionState(
    deletePortfolioCorporateActionAction,
    INITIAL_STATE,
  );
  return (
    <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="font-medium">
          {PORTFOLIO_CORPORATE_ACTION_KIND_LABELS[action.kind]} ·{' '}
          {action.positionLabel}
        </p>
        <p className="text-muted-foreground text-sm">
          {formatDate(action.effectiveAt)} · ratio {action.ratioNumerator}/
          {action.ratioDenominator} · quantité finale{' '}
          {formatQuantity(action.resultingQuantity)}
        </p>
        <p className="text-muted-foreground text-xs">
          {action.resultingQuantitySource ===
          PORTFOLIO_CORPORATE_ACTION_QUANTITY_SOURCES.reported
            ? 'Indiquée sur le relevé'
            : 'Calculée à partir du ratio'}
        </p>
        {state.message ? (
          <StatusAlert
            className="mt-2"
            description={state.message}
            variant={state.status === 'error' ? 'error' : 'success'}
          />
        ) : null}
      </div>
      {!readOnly ? (
        <div className="flex items-center gap-2">
          <AddPortfolioCorporateActionDialog
            accountId={accountId}
            accountKind={accountKind}
            action={action}
            positions={positions}
            transactionLimitReached={false}
          />
          <form action={formAction}>
            <input type="hidden" name="accountId" value={accountId} />
            <input type="hidden" name="actionId" value={action.id} />
            <Button
              aria-label={`Supprimer ${PORTFOLIO_CORPORATE_ACTION_KIND_LABELS[action.kind].toLowerCase()} ${action.positionLabel}`}
              disabled={pending}
              size="icon"
              type="submit"
              variant="ghost"
            >
              <Trash2 aria-hidden="true" className="h-4 w-4" />
            </Button>
          </form>
        </div>
      ) : null}
    </div>
  );
}
