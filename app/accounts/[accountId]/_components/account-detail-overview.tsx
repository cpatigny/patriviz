/**
 * @fileoverview Persistent visual composition for the account overview.
 */

import type { ReactNode } from 'react';

type AccountDetailOverviewProps = {
  analysis?: ReactNode;
  onboarding?: ReactNode;
  state?: ReactNode;
  summary: ReactNode;
};

/**
 * Groups the always-visible financial account regions in their reading order.
 *
 * @param props Existing summary, state, onboarding, and analysis nodes.
 * @returns The presentation-only persistent account overview.
 */
export function AccountDetailOverview({
  analysis,
  onboarding,
  state,
  summary,
}: AccountDetailOverviewProps) {
  return (
    <section
      aria-label="Vue d’ensemble du compte"
      className="space-y-5 sm:space-y-6"
      data-account-detail-overview=""
    >
      {summary}
      {state}
      {onboarding}
      {analysis}
    </section>
  );
}
