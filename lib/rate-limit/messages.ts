/**
 * @fileoverview User-facing rate-limit messages shared by route and action
 * helpers.
 */

import type { RateLimitResult } from './limiter';

export const RATE_LIMITED_ACTION_MESSAGE = 'Trop de tentatives.';
export const RATE_LIMIT_UNAVAILABLE_ACTION_MESSAGE =
  'Le service est momentanément indisponible. Réessayez dans quelques instants.';

/**
 * Returns the user-facing action message for one rejected limiter result.
 *
 * @param result Rejected limiter result.
 * @returns French error message for form/action states.
 */
export function getRateLimitActionMessage(
  result: Exclude<RateLimitResult, { ok: true }>,
) {
  return result.reason === 'unavailable'
    ? RATE_LIMIT_UNAVAILABLE_ACTION_MESSAGE
    : `${RATE_LIMITED_ACTION_MESSAGE} ${formatRetryAfterMessage(
        result.retryAfterSeconds,
      )}`;
}

function formatRetryAfterMessage(retryAfterSeconds: number) {
  if (retryAfterSeconds < 60) {
    return 'Réessayez dans moins d’une minute.';
  }

  const minutes = Math.ceil(retryAfterSeconds / 60);

  if (minutes < 60) {
    return formatMinuteRetryAfterMessage(minutes);
  }

  const hours = Math.ceil(minutes / 60);

  if (hours === 1) {
    return 'Réessayez dans environ 1 heure.';
  }

  return `Réessayez dans environ ${hours} heures.`;
}

function formatMinuteRetryAfterMessage(minutes: number) {
  if (minutes === 1) {
    return 'Réessayez dans environ 1 minute.';
  }

  return `Réessayez dans environ ${minutes} minutes.`;
}
