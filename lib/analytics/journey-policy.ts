/** @fileoverview Pure acquisition milestone policy; no identity or financial payloads. */

export type JourneyMilestone =
  | 'signup_completed'
  | 'portfolio_activated'
  | 'subscription_paid';
export type JourneyState = {
  signupPending: boolean;
  signupClaimed: boolean;
  activationBaseline: boolean;
  activationClaimed: boolean;
  paymentBaseline: boolean;
  paymentClaimed: boolean;
};
export type JourneyFacts = { hasValuation: boolean; hasPayment: boolean };

/**
 * Selects milestones newly observed after the consent baseline.
 * @param state Persisted baseline and delivery claims.
 * @param facts Current durable valuation and verified-payment facts.
 * @returns Eligible event names without user or portfolio properties.
 */
export function getJourneyMilestones(
  state: JourneyState,
  facts: JourneyFacts,
): JourneyMilestone[] {
  const events: JourneyMilestone[] = [];
  if (state.signupPending && !state.signupClaimed)
    events.push('signup_completed');
  if (
    facts.hasValuation &&
    !state.activationBaseline &&
    !state.activationClaimed
  )
    events.push('portfolio_activated');
  if (facts.hasPayment && !state.paymentBaseline && !state.paymentClaimed)
    events.push('subscription_paid');
  return events;
}
