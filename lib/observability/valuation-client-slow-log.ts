/**
 * @fileoverview Privacy-safe client timing payloads for slow valuation
 * mutation diagnostics.
 */

import { z } from 'zod';

export const VALUATION_CLIENT_SLOW_LOG_ENDPOINT =
  '/api/observability/valuation-client-slow';

export const VALUATION_CLIENT_SLOW_LOG_THRESHOLD_MS = 5_000;

const timingSchema = z
  .number()
  .finite()
  .int()
  .min(0)
  .max(10 * 60_000);

export const valuationClientSlowLogPayloadSchema = z
  .object({
    connectionEffectiveType: z.string().min(1).max(32).optional(),
    documentHidden: z.boolean().optional(),
    focused: z.boolean().optional(),
    operation: z.enum(['create', 'delete', 'update']),
    outcome: z.enum(['pagehide_pending', 'success']),
    timings: z
      .object({
        closeRequestToRefreshMs: timingSchema.optional(),
        optimisticMs: timingSchema.optional(),
        pendingDurationMs: timingSchema.optional(),
        submitToCloseRequestMs: timingSchema.optional(),
        submitToOnSuccessMs: timingSchema.optional(),
        submitToPendingMs: timingSchema.optional(),
        submitToRefreshMs: timingSchema.optional(),
        submitToSuccessStateMs: timingSchema.optional(),
        totalMs: timingSchema,
      })
      .strict(),
    visibilityState: z.string().min(1).max(32).optional(),
  })
  .strict();

export type ValuationClientSlowLogPayload = z.infer<
  typeof valuationClientSlowLogPayloadSchema
>;
