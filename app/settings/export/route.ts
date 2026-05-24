import { NextResponse } from 'next/server';

import { getPrivateDataExportCacheHeaders } from '@/lib/auth/data-export-headers';
import { findProfileDataExport } from '@/lib/auth/data-export-repository';
import { requireCurrentProfile } from '@/lib/auth/profile-runtime';
import { getCurrentProfileRateLimitActor } from '@/lib/rate-limit/actions';
import { enforceRateLimit } from '@/lib/rate-limit/limiter';
import { RATE_LIMIT_POLICY_NAMES } from '@/lib/rate-limit/policies';
import { createRateLimitPageResponse } from '@/lib/rate-limit/responses';

/**
 * Streams the current user's Patriviz data as a JSON attachment.
 *
 * @returns JSON export response for the authenticated profile.
 */
export async function GET(): Promise<NextResponse> {
  const currentProfile = await requireCurrentProfile();
  const rateLimit = await enforceRateLimit({
    actor: getCurrentProfileRateLimitActor(currentProfile),
    actorType: 'profile',
    policyName: RATE_LIMIT_POLICY_NAMES.dataExport,
    route: '/settings/export',
  });

  if (!rateLimit.ok) {
    return createRateLimitPageResponse(rateLimit);
  }

  const exportData = await findProfileDataExport({
    profileId: currentProfile.profile.id,
    userId: currentProfile.userId,
  });

  if (!exportData) {
    return createSettingsExportErrorPageResponse(
      'Donn\u00e9es introuvables',
      'Les donn\u00e9es exportables de votre compte ne sont pas disponibles.',
    );
  }

  const exportedAt = new Date();
  const filename = `patriviz-export-${exportedAt.toISOString().slice(0, 10)}.json`;

  return new NextResponse(JSON.stringify(exportData, null, 2), {
    headers: {
      ...getPrivateDataExportCacheHeaders(),
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
}

function createSettingsExportErrorPageResponse(title: string, message: string) {
  return new NextResponse(
    `<!doctype html>
<html lang="fr">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(title)} | Patriviz</title>
    <style>
      :root {
        color-scheme: dark;
        font-family: Manrope, Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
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
    </style>
  </head>
  <body>
    <main>
      <p class="eyebrow">Export de donn\u00e9es</p>
      <h1>${escapeHtml(title)}</h1>
      <p class="message">${escapeHtml(message)}</p>
    </main>
  </body>
</html>`,
    {
      headers: {
        ...getPrivateDataExportCacheHeaders(),
        'Content-Type': 'text/html; charset=utf-8',
      },
      status: 404,
    },
  );
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
