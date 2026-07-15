/**
 * @fileoverview Shared utilities for calculator scenarios.
 */

import {
  CALCULATOR_SCENARIO_VERSION,
  type CalculatorScenarioEnvelope,
  type CalculatorScenarioInput,
  type CalculatorScenarioKind,
  type SharedScenarioPayload,
} from './scenario-types';

/**
 * Creates a non-guessable local id.
 *
 * @returns Local identifier unrelated to financial data.
 */
export function createScenarioId() {
  const browserCrypto = globalThis.crypto;

  if (browserCrypto?.randomUUID) {
    return browserCrypto.randomUUID();
  }

  const randomBytes = new Uint8Array(16);

  if (browserCrypto?.getRandomValues) {
    browserCrypto.getRandomValues(randomBytes);
  } else {
    for (let index = 0; index < randomBytes.length; index += 1) {
      randomBytes[index] = Math.floor(Math.random() * 256);
    }
  }

  return Array.from(randomBytes, (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
}

/**
 * Builds a saved scenario envelope.
 *
 * @param input Scenario data.
 * @returns Versioned local envelope.
 */
export function createScenarioEnvelope(input: {
  calculator: CalculatorScenarioKind;
  name: string;
  scenarioInput: CalculatorScenarioInput;
}): CalculatorScenarioEnvelope {
  const now = new Date().toISOString();

  return {
    calculator: input.calculator,
    createdAt: now,
    id: createScenarioId(),
    input: input.scenarioInput,
    name: normalizeScenarioName(input.name),
    updatedAt: now,
    version: CALCULATOR_SCENARIO_VERSION,
  };
}

/**
 * Builds a shared payload without local metadata.
 *
 * @param input Calculator and input.
 * @returns Minimal shared scenario payload.
 */
export function createSharedScenarioPayload(input: {
  calculator: CalculatorScenarioKind;
  scenarioInput: CalculatorScenarioInput;
}): SharedScenarioPayload {
  return {
    calculator: input.calculator,
    input: input.scenarioInput,
    version: CALCULATOR_SCENARIO_VERSION,
  };
}

/**
 * Normalizes a scenario name for local display/storage.
 *
 * @param name User-entered scenario name.
 * @returns Trimmed scenario name.
 */
export function normalizeScenarioName(name: string) {
  return name.trim().slice(0, 80);
}

/**
 * Produces a stable input string for dirty-state comparison.
 *
 * @param input Calculator input.
 * @returns Stable JSON representation.
 */
export function normalizeScenarioInput(input: CalculatorScenarioInput) {
  return JSON.stringify(sortValue(input));
}

function sortValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortValue);
  }

  if (!value || typeof value !== 'object') {
    return value;
  }

  return Object.fromEntries(
    Object.entries(value)
      .toSorted(([leftKey], [rightKey]) => leftKey.localeCompare(rightKey))
      .map(([key, nestedValue]) => [key, sortValue(nestedValue)]),
  );
}
