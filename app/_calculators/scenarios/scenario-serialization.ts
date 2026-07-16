/**
 * @fileoverview URL-fragment serialization for calculator scenarios.
 */

import {
  MAX_SCENARIO_FRAGMENT_LENGTH,
  MAX_SCENARIO_JSON_LENGTH,
  type SharedScenarioPayload,
} from './scenario-types';
import { migrateSharedScenarioPayload } from './scenario-migrations';

const SCENARIO_HASH_PREFIX = '#scenario=';

export type ScenarioDecodeResult =
  | { payload: SharedScenarioPayload; status: 'loaded' }
  | { status: 'empty' | 'invalid' | 'too_large' };

/**
 * Encodes a shared scenario into a URL hash fragment.
 *
 * @param payload Shared scenario payload without local metadata.
 * @returns Hash fragment, or null when too large.
 */
export function encodeScenarioHash(payload: SharedScenarioPayload) {
  const json = JSON.stringify(payload);

  if (json.length > MAX_SCENARIO_JSON_LENGTH) {
    return null;
  }

  const encoded = bytesToBase64Url(new TextEncoder().encode(json));
  const hash = `${SCENARIO_HASH_PREFIX}${encoded}`;

  return hash.length <= MAX_SCENARIO_FRAGMENT_LENGTH ? hash : null;
}

/**
 * Decodes and validates a calculator scenario from a URL hash.
 *
 * @param hash Browser location hash.
 * @returns Decode result without throwing.
 */
export function decodeScenarioHash(hash: string): ScenarioDecodeResult {
  if (!hash.startsWith(SCENARIO_HASH_PREFIX)) {
    return { status: 'empty' };
  }

  if (hash.length > MAX_SCENARIO_FRAGMENT_LENGTH) {
    return { status: 'too_large' };
  }

  const encodedPayload = hash.slice(SCENARIO_HASH_PREFIX.length);

  try {
    const json = new TextDecoder().decode(base64UrlToBytes(encodedPayload));

    if (json.length > MAX_SCENARIO_JSON_LENGTH) {
      return { status: 'too_large' };
    }

    const migratedPayload = migrateSharedScenarioPayload(JSON.parse(json));

    return migratedPayload
      ? { payload: migratedPayload, status: 'loaded' }
      : { status: 'invalid' };
  } catch {
    return { status: 'invalid' };
  }
}

/**
 * Builds a canonical URL without search or hash.
 *
 * @param location Browser location.
 * @returns Canonical calculator URL.
 */
export function getCanonicalCalculatorUrl(location: Location) {
  return `${location.origin}${location.pathname}`;
}

/**
 * Appends the scenario fragment to the canonical calculator URL.
 *
 * @param location Browser location.
 * @param payload Shared scenario payload.
 * @returns Shareable URL or null when too large.
 */
export function buildScenarioShareUrl(
  location: Location,
  payload: SharedScenarioPayload,
) {
  const hash = encodeScenarioHash(payload);

  return hash ? `${getCanonicalCalculatorUrl(location)}${hash}` : null;
}

function bytesToBase64Url(bytes: Uint8Array) {
  let binary = '';

  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary)
    .replace(/\+/gu, '-')
    .replace(/\//gu, '_')
    .replace(/=+$/u, '');
}

function base64UrlToBytes(value: string) {
  const normalized = value.replace(/-/gu, '+').replace(/_/gu, '/');
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);

  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }

  return bytes;
}
