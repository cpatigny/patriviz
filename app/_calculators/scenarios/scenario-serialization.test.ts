import { beforeEach, describe, expect, it } from '@jest/globals';

import {
  decodeScenarioHash,
  encodeScenarioHash,
  getCanonicalCalculatorUrl,
} from './scenario-serialization';
import {
  CALCULATOR_SCENARIO_STORAGE_KEY,
  MAX_SAVED_SCENARIOS,
  type SharedScenarioPayload,
} from './scenario-types';
import { createScenarioEnvelope } from './scenario-utils';
import { scenarioStorageKey } from './scenario-owner';
import { readStoredScenarios, writeStoredScenarios } from './scenario-storage';

const periodInput = {
  endDate: '2026-12-31',
  endValue: '12100',
  flows: [
    {
      amount: '1000',
      date: '2026-06-01',
      id: 'deposit-1',
      kind: 'deposit' as const,
    },
  ],
  startDate: '2026-01-01',
  startValue: '10000',
};

const sharedPayload: SharedScenarioPayload = {
  calculator: 'portfolio-performance',
  input: periodInput,
  version: 1,
};

describe('calculator scenario serialization', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.history.replaceState(
      null,
      '',
      '/calculateur-performance-portefeuille',
    );
  });

  it('serializes shared scenarios in a URL fragment without local metadata', () => {
    const hash = encodeScenarioHash(sharedPayload);

    expect(hash).toMatch(/^#scenario=/u);
    expect(hash).not.toContain('?scenario=');

    const decoded = decodeScenarioHash(hash ?? '');

    expect(decoded.status).toBe('loaded');

    if (decoded.status !== 'loaded') {
      return;
    }

    expect(decoded.payload).toEqual(sharedPayload);
    expect(JSON.stringify(decoded.payload)).not.toContain('createdAt');
    expect(JSON.stringify(decoded.payload)).not.toContain('updatedAt');
    expect(JSON.stringify(decoded.payload)).not.toContain('name');
    expect(JSON.stringify(decoded.payload)).not.toContain('result');
  });

  it('keeps canonical calculator URLs free of query strings and fragments', () => {
    window.history.replaceState(
      null,
      '',
      '/calculateur-performance-portefeuille?scenario=bad#scenario=good',
    );

    expect(getCanonicalCalculatorUrl(window.location)).toBe(
      'http://localhost/calculateur-performance-portefeuille',
    );
  });

  it('rejects unknown versions, unknown calculators, extra properties, and oversized payloads', () => {
    expect(
      decodeScenarioHash(encodeRawHash({ ...sharedPayload, version: 999 }))
        .status,
    ).toBe('invalid');
    expect(
      decodeScenarioHash(
        encodeRawHash({ ...sharedPayload, calculator: 'unknown' }),
      ).status,
    ).toBe('invalid');
    expect(
      decodeScenarioHash(
        encodeRawHash({ ...sharedPayload, name: '<script>alert(1)</script>' }),
      ).status,
    ).toBe('invalid');
    expect(decodeScenarioHash(`#scenario=${'a'.repeat(10_000)}`).status).toBe(
      'too_large',
    );
  });
});

describe('calculator scenario storage', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('stores only valid scenario envelopes up to the local limit', () => {
    const scenarios = Array.from({ length: MAX_SAVED_SCENARIOS }, (_, index) =>
      createScenarioEnvelope({
        calculator: 'portfolio-performance',
        name: `Scénario ${index + 1}`,
        scenarioInput: periodInput,
      }),
    );

    expect(writeStoredScenarios(scenarios).status).toBe('saved');
    expect(readStoredScenarios().scenarios).toHaveLength(MAX_SAVED_SCENARIOS);
    expect(
      writeStoredScenarios([
        ...scenarios,
        createScenarioEnvelope({
          calculator: 'portfolio-performance',
          name: 'Scénario en trop',
          scenarioInput: periodInput,
        }),
      ]).status,
    ).toBe('limit_reached');
  });

  it('isolates saved scenarios between profiles without assigning legacy data', () => {
    const item = createScenarioEnvelope({
      calculator: 'portfolio-performance',
      name: 'Private',
      scenarioInput: periodInput,
    });
    writeStoredScenarios([item]);
    expect(readStoredScenarios(scenarioStorageKey('a')).scenarios).toHaveLength(
      0,
    );
    expect(writeStoredScenarios([item], scenarioStorageKey('a')).status).toBe(
      'saved',
    );
    expect(readStoredScenarios(scenarioStorageKey('b')).scenarios).toHaveLength(
      0,
    );
    expect(readStoredScenarios(scenarioStorageKey('a')).scenarios).toHaveLength(
      1,
    );
  });
  it('refuses to write scenarios that would be rejected on reload', () => {
    const invalidScenario = createScenarioEnvelope({
      calculator: 'portfolio-performance',
      name: 'Scénario invalide',
      scenarioInput: {
        ...periodInput,
        startDate: '01/01/2026',
      },
    });

    expect(writeStoredScenarios([invalidScenario]).status).toBe(
      'invalid_payload',
    );
    expect(readStoredScenarios().scenarios).toHaveLength(0);
  });

  it('handles corrupted and unavailable localStorage without throwing', () => {
    window.localStorage.setItem(CALCULATOR_SCENARIO_STORAGE_KEY, '{bad-json');

    expect(readStoredScenarios()).toEqual({
      scenarios: [],
      status: 'corrupted',
    });

    const originalLocalStorage = window.localStorage;

    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('blocked');
      },
    });

    expect(readStoredScenarios()).toEqual({
      scenarios: [],
      status: 'unavailable',
    });
    expect(writeStoredScenarios([]).status).toBe('unavailable');

    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      value: originalLocalStorage,
    });
  });
});

function encodeRawHash(value: unknown) {
  return `#scenario=${Buffer.from(JSON.stringify(value), 'utf8').toString('base64url')}`;
}
