/**
 * @fileoverview Browser-local storage for calculator scenarios.
 */

import {
  CALCULATOR_SCENARIO_STORAGE_KEY,
  MAX_SAVED_SCENARIOS,
  type CalculatorScenarioEnvelope,
} from './scenario-types';
import { migrateStoredScenarioEnvelope } from './scenario-migrations';
import { scenarioEnvelopeListSchema } from './scenario-schemas';

export type ScenarioStorageReadResult =
  | { scenarios: CalculatorScenarioEnvelope[]; status: 'available' }
  | { scenarios: []; status: 'corrupted' | 'unavailable' };

export type ScenarioStorageWriteResult =
  | { scenarios: CalculatorScenarioEnvelope[]; status: 'saved' }
  | {
      status:
        | 'invalid_payload'
        | 'limit_reached'
        | 'quota_exceeded'
        | 'unavailable';
    };

/**
 * Reads supported calculator scenarios from localStorage.
 *
 * @returns Storage availability and supported scenarios.
 */
export function readStoredScenarios(
  key: string = CALCULATOR_SCENARIO_STORAGE_KEY,
): ScenarioStorageReadResult {
  const storage = getLocalStorage();

  if (!storage) {
    return { scenarios: [], status: 'unavailable' };
  }

  try {
    const rawScenarios = storage.getItem(key);

    if (!rawScenarios) {
      return { scenarios: [], status: 'available' };
    }

    const parsedScenarios = JSON.parse(rawScenarios);

    if (!Array.isArray(parsedScenarios)) {
      return { scenarios: [], status: 'corrupted' };
    }

    return {
      scenarios: parsedScenarios.flatMap((scenario) => {
        const migratedScenario = migrateStoredScenarioEnvelope(scenario);

        return migratedScenario ? [migratedScenario] : [];
      }),
      status: 'available',
    };
  } catch {
    return { scenarios: [], status: 'corrupted' };
  }
}

/**
 * Saves the provided scenario list to localStorage.
 *
 * @param scenarios Complete scenario list to persist.
 * @returns Save status.
 */
export function writeStoredScenarios(
  scenarios: readonly CalculatorScenarioEnvelope[],
  key: string = CALCULATOR_SCENARIO_STORAGE_KEY,
): ScenarioStorageWriteResult {
  const storage = getLocalStorage();

  if (!storage) {
    return { status: 'unavailable' };
  }

  if (scenarios.length > MAX_SAVED_SCENARIOS) {
    return { status: 'limit_reached' };
  }

  const validation = scenarioEnvelopeListSchema.safeParse(scenarios);

  if (!validation.success) {
    return { status: 'invalid_payload' };
  }

  try {
    storage.setItem(key, JSON.stringify(validation.data));

    return { scenarios: validation.data, status: 'saved' };
  } catch (error) {
    return isQuotaExceededError(error)
      ? { status: 'quota_exceeded' }
      : { status: 'unavailable' };
  }
}

/**
 * Removes every saved calculator scenario from localStorage.
 *
 * @returns True when storage was reachable.
 */
export function clearStoredScenarios(
  key: string = CALCULATOR_SCENARIO_STORAGE_KEY,
) {
  const storage = getLocalStorage();

  if (!storage) {
    return false;
  }

  try {
    storage.removeItem(key);

    return true;
  } catch {
    return false;
  }
}

function getLocalStorage() {
  if (typeof window === 'undefined') {
    return null;
  }

  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function isQuotaExceededError(error: unknown) {
  return (
    error instanceof DOMException &&
    (error.name === 'QuotaExceededError' ||
      error.name === 'NS_ERROR_DOM_QUOTA_REACHED')
  );
}
