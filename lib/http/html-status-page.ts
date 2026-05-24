/**
 * @fileoverview Shared HTML status page responses for browser-facing route
 * handlers.
 */

import { NextResponse } from 'next/server';

type HtmlStatusPageResponseInput = {
  eyebrow: string;
  headers?: HeadersInit | undefined;
  message: string;
  panel?: string | undefined;
  status: number;
  title: string;
};

/**
 * Builds a compact branded HTML response for browser-facing route errors.
 *
 * @param input Status code, copy, optional extra headers, and optional panel
 * copy.
 * @returns HTML NextResponse with a UTF-8 content type.
 */
export function createHtmlStatusPageResponse(
  input: HtmlStatusPageResponseInput,
) {
  const headers = new Headers(input.headers);
  headers.set('Content-Type', 'text/html; charset=utf-8');

  return new NextResponse(createHtmlStatusPage(input), {
    headers,
    status: input.status,
  });
}

function createHtmlStatusPage(input: HtmlStatusPageResponseInput) {
  const panel = input.panel
    ? `<p class="panel">${escapeHtml(input.panel)}</p>`
    : '';

  return `<!doctype html>
<html lang="fr">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(input.title)} | Patriviz</title>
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
      <p class="eyebrow">${escapeHtml(input.eyebrow)}</p>
      <h1>${escapeHtml(input.title)}</h1>
      <p class="message">${escapeHtml(input.message)}</p>
      ${panel}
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
