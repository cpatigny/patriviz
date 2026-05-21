/**
 * @fileoverview HTTP response helpers for rate-limited routes.
 */

import { NextResponse } from 'next/server';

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

  return new NextResponse(createRateLimitPageHtml({ message, status }), {
    headers: {
      ...Object.fromEntries(createRateLimitHeaders(result).entries()),
      'Content-Type': 'text/html; charset=utf-8',
    },
    status,
  });
}

function createRateLimitPageHtml(input: { message: string; status: number }) {
  const title =
    input.status === 503
      ? 'Service momentanément indisponible'
      : 'Trop de tentatives';

  return `<!doctype html>
<html lang="fr">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(title)} | Patriviz</title>
    <style>
      :root {
        color-scheme: dark;
        font-family:
          Manrope, Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont,
          "Segoe UI", sans-serif;
        background: #070707;
        color: #ffffff;
      }

      body {
        min-height: 100vh;
        margin: 0;
        display: grid;
        place-items: center;
        background: #070707;
        padding: 1rem;
        box-sizing: border-box;
      }

      main {
        width: min(100%, 34rem);
        border: 1px solid rgb(205 223 255 / 0.08);
        border-radius: 1rem;
        background: #101318;
        padding: 1.5rem;
        box-shadow: 0 1.5rem 5rem rgb(0 0 0 / 0.34);
        box-sizing: border-box;
      }

      .eyebrow {
        margin: 0 0 0.75rem;
        color: #35d7a4;
        font-size: 0.75rem;
        font-weight: 600;
        letter-spacing: 0.18em;
        text-transform: uppercase;
      }

      h1 {
        margin: 0;
        color: #ffffff;
        font-size: clamp(1.75rem, 5vw, 2.5rem);
        line-height: 1.12;
        letter-spacing: 0;
      }

      .message {
        margin: 1.25rem 0 0;
        color: #9aa2ae;
        font-size: 1rem;
        line-height: 1.7;
      }

      .panel {
        margin: 1.5rem 0 0;
        border: 1px solid rgb(53 215 164 / 0.24);
        border-radius: 0.75rem;
        background: rgb(53 215 164 / 0.08);
        padding: 1rem 1rem 1rem 1.125rem;
        color: #c9d6d1;
        font-size: 0.9375rem;
        line-height: 1.6;
      }

      @media (max-width: 40rem) {
        main {
          padding: 1.25rem;
        }

        .message {
          font-size: 1rem;
        }
      }
    </style>
  </head>
  <body>
    <main>
      <p class="eyebrow">Accès temporairement limité</p>
      <h1>${escapeHtml(title)}</h1>
      <p class="message">${escapeHtml(input.message)}</p>
      <p class="panel">Cette protection limite les rafraîchissements et appels répétés afin de préserver l’accès à votre espace Patriviz.</p>
    </main>
  </body>
</html>`;
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
