/**
 * @fileoverview Central rate-limit policy definitions for request, route, and
 * server-action throttling.
 */

export type RateLimitPolicy = {
  limit: number;
  windowMs: number;
};

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;

export const RATE_LIMIT_POLICY_NAMES = {
  adminAggregateRebuild: 'ADMIN_AGGREGATE_REBUILD',
  adminDataExport: 'ADMIN_DATA_EXPORT',
  authCallback: 'AUTH_CALLBACK',
  authRead: 'AUTH_READ',
  authSignin: 'AUTH_SIGNIN',
  billingMutation: 'BILLING_MUTATION',
  cronEndpoint: 'CRON_ENDPOINT',
  dataExport: 'DATA_EXPORT',
  globalRequest: 'GLOBAL_REQUEST',
  importApply: 'IMPORT_APPLY',
  importStage: 'IMPORT_STAGE',
  mutationDefault: 'MUTATION_DEFAULT',
  readExpensive: 'READ_EXPENSIVE',
  sensitiveMutation: 'SENSITIVE_MUTATION',
  stripeWebhook: 'STRIPE_WEBHOOK',
} as const;

export type RateLimitPolicyName =
  (typeof RATE_LIMIT_POLICY_NAMES)[keyof typeof RATE_LIMIT_POLICY_NAMES];

export const RATE_LIMIT_POLICIES = {
  [RATE_LIMIT_POLICY_NAMES.adminAggregateRebuild]: {
    limit: 3,
    windowMs: HOUR_MS,
  },
  [RATE_LIMIT_POLICY_NAMES.adminDataExport]: {
    limit: 20,
    windowMs: HOUR_MS,
  },
  [RATE_LIMIT_POLICY_NAMES.authCallback]: {
    limit: 10,
    windowMs: 10 * MINUTE_MS,
  },
  [RATE_LIMIT_POLICY_NAMES.authRead]: {
    limit: 600,
    windowMs: 10 * MINUTE_MS,
  },
  [RATE_LIMIT_POLICY_NAMES.authSignin]: {
    limit: 10,
    windowMs: 10 * MINUTE_MS,
  },
  [RATE_LIMIT_POLICY_NAMES.billingMutation]: {
    limit: 10,
    windowMs: 10 * MINUTE_MS,
  },
  [RATE_LIMIT_POLICY_NAMES.cronEndpoint]: {
    limit: 20,
    windowMs: HOUR_MS,
  },
  [RATE_LIMIT_POLICY_NAMES.dataExport]: {
    limit: 3,
    windowMs: HOUR_MS,
  },
  [RATE_LIMIT_POLICY_NAMES.globalRequest]: {
    limit: 10_000,
    windowMs: 5 * MINUTE_MS,
  },
  [RATE_LIMIT_POLICY_NAMES.importApply]: {
    limit: 5,
    windowMs: 10 * MINUTE_MS,
  },
  [RATE_LIMIT_POLICY_NAMES.importStage]: {
    limit: 10,
    windowMs: 10 * MINUTE_MS,
  },
  [RATE_LIMIT_POLICY_NAMES.mutationDefault]: {
    limit: 60,
    windowMs: 5 * MINUTE_MS,
  },
  [RATE_LIMIT_POLICY_NAMES.readExpensive]: {
    limit: 120,
    windowMs: 5 * MINUTE_MS,
  },
  [RATE_LIMIT_POLICY_NAMES.sensitiveMutation]: {
    limit: 5,
    windowMs: 15 * MINUTE_MS,
  },
  [RATE_LIMIT_POLICY_NAMES.stripeWebhook]: {
    limit: 120,
    windowMs: MINUTE_MS,
  },
} as const satisfies Record<RateLimitPolicyName, RateLimitPolicy>;

/**
 * Returns the configured limit and window for one named policy.
 *
 * @param policyName Stable policy identifier.
 * @returns Policy configuration.
 */
export function getRateLimitPolicy(
  policyName: RateLimitPolicyName,
): RateLimitPolicy {
  return RATE_LIMIT_POLICIES[policyName];
}
