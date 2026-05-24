/**
 * @fileoverview HTTP response helpers for rate-limited routes.
 */

import { NextResponse } from 'next/server';

import { createHtmlStatusPageResponse } from '@/lib/http/html-status-page';

import type { RateLimitResult } from './limiter';
import { getRateLimitActionMessage } from './messages';

/**
 * Returns headers describing one limiter result.
 *
 * @param result Rate-limit result.
 * @returns HTTP headers suitable for route/proxy responses.
 */
export function createRateLimitHeaders(result: RateLimitResult) {
  const headers = new Headers();

  headers.set('RateLimit-Limit', result.limit.toString());
  headers.set('RateLimit-Remaining', result.remaining.toString());
  headers.set(
    'RateLimit-Reset',
    Math.ceil(result.resetAt.getTime() / 1000).toString(),
  );

  if (!result.ok) {
    headers.set('Retry-After', result.retryAfterSeconds.toString());
  }

  return headers;
}

/**
 * Builds a JSON response for exceeded limits or fail-closed limiter outages.
 *
 * @param result Rejected limiter result.
 * @returns 429 or 503 JSON response.
 */
export function createRateLimitResponse(
  result: Exclude<RateLimitResult, { ok: true }>,
) {
  const isUnavailable = result.reason === 'unavailable';

  return NextResponse.json(
    {
      message: getRateLimitActionMessage(result),
    },
    {
      headers: createRateLimitHeaders(result),
      status: isUnavailable ? 503 : 429,
    },
  );
}

/**
 * Builds an HTML response for browser page requests rejected by the limiter.
 *
 * @param result Rejected limiter result.
 * @returns Branded 429 or 503 HTML response.
 */
export function createRateLimitPageResponse(
  result: Exclude<RateLimitResult, { ok: true }>,
) {
  const isUnavailable = result.reason === 'unavailable';
  const message = getRateLimitActionMessage(result);
  const status = isUnavailable ? 503 : 429;

  return createHtmlStatusPageResponse({
    eyebrow: 'Accès temporairement limité',
    headers: createRateLimitHeaders(result),
    message,
    panel:
      'Cette protection limite les rafraîchissements et appels répétés afin de préserver l’accès à votre espace Patriviz.',
    status,
    title:
      status === 503
        ? 'Service momentanément indisponible'
        : 'Trop de tentatives',
  });
}
