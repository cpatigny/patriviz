'use client';

import { useActionState, useState } from 'react';
import { RefreshCcw } from 'lucide-react';

import { ActionButton } from '@/components/ui/action';
import { Input } from '@/components/ui/input';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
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
            Scope
          </label>
          <select
            className="flex w-full rounded-xl border border-border bg-muted px-3.5 py-3 text-sm text-white outline-none transition-colors hover:bg-app-fill-hover focus-visible:ring-2 focus-visible:ring-white/20"
            id="portfolio-analytics-rebuild-scope"
            name="scope"
            onChange={(event) => setScope(event.target.value as RebuildScope)}
            value={scope}
          >
            <option value={ADMIN_PORTFOLIO_ANALYTICS_REBUILD_SCOPES.profile}>
              Profile
            </option>
            <option value={ADMIN_PORTFOLIO_ANALYTICS_REBUILD_SCOPES.account}>
              Account
            </option>
            <option value={ADMIN_PORTFOLIO_ANALYTICS_REBUILD_SCOPES.all}>
              Global
            </option>
          </select>
        </div>

        <div className="space-y-2">
          <label
            className="text-sm font-medium text-zinc-200"
            htmlFor="portfolio-analytics-rebuild-profile-id"
          >
            Profile ID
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
            Account ID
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
        {pending ? 'Rebuild en cours...' : 'Rebuild analytics'}
      </ActionButton>
    </form>
  );
}
