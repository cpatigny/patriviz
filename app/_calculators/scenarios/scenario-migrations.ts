/**
 * @fileoverview Explicit migration boundary for local calculator scenarios.
 */

import {
  scenarioEnvelopeSchema,
  sharedScenarioPayloadSchema,
} from './scenario-schemas';

/**
 * Validates and migrates a shared URL payload.
 *
 * @param value Unknown decoded payload.
 * @returns A supported v1 payload, or null when unsupported.
 */
export function migrateSharedScenarioPayload(value: unknown) {
  const result = sharedScenarioPayloadSchema.safeParse(value);

  return result.success ? result.data : null;
}

/**
 * Validates and migrates one stored scenario envelope.
 *
 * @param value Unknown stored scenario.
 * @returns A supported v1 envelope, or null when unsupported.
 */
export function migrateStoredScenarioEnvelope(value: unknown) {
  const result = scenarioEnvelopeSchema.safeParse(value);

  return result.success ? result.data : null;
}
