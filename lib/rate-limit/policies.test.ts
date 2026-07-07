import { describe, expect, it } from '@jest/globals';

import { RATE_LIMIT_POLICIES, RATE_LIMIT_POLICY_NAMES } from './policies';

describe('rate-limit policies', () => {
  it('keeps production policy values centralized', () => {
    expect(RATE_LIMIT_POLICIES).toEqual({
      [RATE_LIMIT_POLICY_NAMES.adminAggregateRebuild]: {
        limit: 3,
        windowMs: 3_600_000,
      },
      [RATE_LIMIT_POLICY_NAMES.adminDataExport]: {
        limit: 20,
        windowMs: 3_600_000,
      },
      [RATE_LIMIT_POLICY_NAMES.authCallback]: {
        limit: 10,
        windowMs: 600_000,
      },
      [RATE_LIMIT_POLICY_NAMES.authRead]: {
        limit: 600,
        windowMs: 600_000,
      },
      [RATE_LIMIT_POLICY_NAMES.authSignin]: {
        limit: 10,
        windowMs: 600_000,
      },
      [RATE_LIMIT_POLICY_NAMES.billingMutation]: {
        limit: 10,
        windowMs: 600_000,
      },
      [RATE_LIMIT_POLICY_NAMES.cronEndpoint]: {
        limit: 20,
        windowMs: 3_600_000,
      },
      [RATE_LIMIT_POLICY_NAMES.dataExport]: {
        limit: 3,
        windowMs: 3_600_000,
      },
      [RATE_LIMIT_POLICY_NAMES.globalRequest]: {
        limit: 10_000,
        windowMs: 300_000,
      },
      [RATE_LIMIT_POLICY_NAMES.importApply]: {
        limit: 5,
        windowMs: 600_000,
      },
      [RATE_LIMIT_POLICY_NAMES.importStage]: {
        limit: 10,
        windowMs: 600_000,
      },
      [RATE_LIMIT_POLICY_NAMES.mutationDefault]: {
        limit: 60,
        windowMs: 300_000,
      },
      [RATE_LIMIT_POLICY_NAMES.readExpensive]: {
        limit: 120,
        windowMs: 300_000,
      },
      [RATE_LIMIT_POLICY_NAMES.sensitiveMutation]: {
        limit: 5,
        windowMs: 900_000,
      },
      [RATE_LIMIT_POLICY_NAMES.stripeWebhook]: {
        limit: 120,
        windowMs: 60_000,
      },
    });
  });
});
