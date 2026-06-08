'use client';

import { useActionState, useState } from 'react';
import { RefreshCcw } from 'lucide-react';

import { ActionButton } from '@/components/ui/action';
import { Input } from '@/components/ui/input';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { StatusAlert } from '@/components/ui/status-alert';
import { ADMIN_PORTFOLIO_ANALYTICS_REBUILD_SCOPES } from '@/lib/validation/admin-portfolio-analytics-rebuild';

import {
  rebuildPortfolioAnalyticsAggregatesAction,
  type AdminPortfolioAnalyticsRebuildState,
} from './actions';

const INITIAL_REBUILD_STATE: AdminPortfolioAnalyticsRebuildState = {
  details: null,
  message: null,
  status: 'idle',
};

type RebuildScope =
  (typeof ADMIN_PORTFOLIO_ANALYTICS_REBUILD_SCOPES)[keyof typeof ADMIN_PORTFOLIO_ANALYTICS_REBUILD_SCOPES];

/**
 * Renders the owner-only portfolio analytics aggregate rebuild form.
 *
 * @returns Admin action form with scoped inputs and result feedback.
 */
export function PortfolioAnalyticsRebuildForm() {
  const [scope, setScope] = useState<RebuildScope>(
    ADMIN_PORTFOLIO_ANALYTICS_REBUILD_SCOPES.profile,
  );
  const [state, formAction, pending] = useActionState(
    rebuildPortfolioAnalyticsAggregatesAction,
    INITIAL_REBUILD_STATE,
  );
  const needsProfileId =
    scope === ADMIN_PORTFOLIO_ANALYTICS_REBUILD_SCOPES.account ||
    scope === ADMIN_PORTFOLIO_ANALYTICS_REBUILD_SCOPES.profile;
  const needsAccountId =
    scope === ADMIN_PORTFOLIO_ANALYTICS_REBUILD_SCOPES.account;

  return (
    <form action={formAction} className="mt-5 space-y-5">
      <div className="grid gap-4 md:grid-cols-3">
        <div className="space-y-2">
          <label
            className="text-sm font-medium text-zinc-200"
            htmlFor="portfolio-analytics-rebuild-scope"
          >
            Portée
          </label>
          <input type="hidden" name="scope" value={scope} />
          <Select
            onValueChange={(value) => setScope(normalizeRebuildScope(value))}
            value={scope}
          >
            <SelectTrigger
              aria-label="Portée de la reconstruction"
              className="w-full border-border bg-muted px-3.5 text-white hover:bg-app-fill-hover"
              id="portfolio-analytics-rebuild-scope"
              size="lg"
            >
              <SelectValue>{getRebuildScopeLabel(scope)}</SelectValue>
            </SelectTrigger>
            <SelectContent className="rounded-xl border-border bg-card text-white">
              <SelectItem
                value={ADMIN_PORTFOLIO_ANALYTICS_REBUILD_SCOPES.profile}
                size="lg"
              >
                Profil
              </SelectItem>
              <SelectItem
                value={ADMIN_PORTFOLIO_ANALYTICS_REBUILD_SCOPES.account}
                size="lg"
              >
                Compte
              </SelectItem>
              <SelectItem
                value={ADMIN_PORTFOLIO_ANALYTICS_REBUILD_SCOPES.all}
                size="lg"
              >
                Globale
              </SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <label
            className="text-sm font-medium text-zinc-200"
            htmlFor="portfolio-analytics-rebuild-profile-id"
          >
            Identifiant profil
          </label>
          <Input
            autoComplete="off"
            className="border-border bg-muted text-white"
            disabled={!needsProfileId || pending}
            id="portfolio-analytics-rebuild-profile-id"
            name="profileId"
            placeholder="profile_..."
            required={needsProfileId}
          />
        </div>

        <div className="space-y-2">
          <label
            className="text-sm font-medium text-zinc-200"
            htmlFor="portfolio-analytics-rebuild-account-id"
          >
            Identifiant compte
          </label>
          <Input
            autoComplete="off"
            className="border-border bg-muted text-white"
            disabled={!needsAccountId || pending}
            id="portfolio-analytics-rebuild-account-id"
            name="accountId"
            placeholder="account_..."
            required={needsAccountId}
          />
        </div>
      </div>

      {state.message ? (
        <StatusAlert
          className="rounded-xl !px-3 !py-3"
          description={
            state.details ? (
              <>
                {state.message}
                <span className="mt-1 block text-xs">{state.details}</span>
              </>
            ) : (
              state.message
            )
          }
          variant={state.status === 'success' ? 'success' : 'error'}
        />
      ) : null}

      <ActionButton
        disabled={pending}
        iconStart={
          pending ? (
            <LoadingSpinner />
          ) : (
            <RefreshCcw aria-hidden="true" className="h-4 w-4" />
          )
        }
        type="submit"
        variant="primary"
      >
        {pending ? 'Reconstruction en cours...' : 'Reconstruire les agrégats'}
      </ActionButton>
    </form>
  );
}

function normalizeRebuildScope(value: string | null): RebuildScope {
  if (value === ADMIN_PORTFOLIO_ANALYTICS_REBUILD_SCOPES.account) {
    return value;
  }

  if (value === ADMIN_PORTFOLIO_ANALYTICS_REBUILD_SCOPES.all) {
    return value;
  }

  return ADMIN_PORTFOLIO_ANALYTICS_REBUILD_SCOPES.profile;
}

function getRebuildScopeLabel(scope: RebuildScope) {
  if (scope === ADMIN_PORTFOLIO_ANALYTICS_REBUILD_SCOPES.account) {
    return 'Compte';
  }

  if (scope === ADMIN_PORTFOLIO_ANALYTICS_REBUILD_SCOPES.all) {
    return 'Globale';
  }

  return 'Profil';
}
