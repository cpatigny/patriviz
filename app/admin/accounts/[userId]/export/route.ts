import { NextResponse } from 'next/server';

import { requireAuthenticatedAdminAppUser } from '@/lib/auth/app-shell-runtime';
import { findAdminAccountDetailById } from '@/lib/auth/accounts-admin-repository';
import { getPrivateDataExportCacheHeaders } from '@/lib/auth/data-export-headers';
import { findProfileDataExport } from '@/lib/auth/data-export-repository';
import { requireCurrentProfile } from '@/lib/auth/profile-runtime';
import {
  findSensitiveAuthReadinessByUserId,
  SENSITIVE_AUTH_PURPOSES,
} from '@/lib/auth/sensitive-auth-store';
import { getCurrentProfileRateLimitActor } from '@/lib/rate-limit/actions';
import { enforceRateLimit } from '@/lib/rate-limit/limiter';
import { RATE_LIMIT_POLICY_NAMES } from '@/lib/rate-limit/policies';
import { createRateLimitPageResponse } from '@/lib/rate-limit/responses';

type AdminAccountExportRouteContext = {
  params: Promise<{
    userId: string;
  }>;
};

/**
 * Streams one target user's Patriviz data as a JSON attachment for admin
 * privacy operations.
 *
 * @param _request Incoming request, unused because the route is path-scoped.
 * @param context Dynamic route params containing the target user id.
 * @returns JSON export response for the requested active user.
 */
export async function GET(
  _request: Request,
  context: AdminAccountExportRouteContext,
): Promise<NextResponse> {
  const [{ userId }, adminProfile] = await Promise.all([
    context.params,
    requireCurrentProfile(),
    requireAuthenticatedAdminAppUser(),
  ]);
  const rateLimit = await enforceRateLimit({
    action: 'adminAccountDataExport',
    actor: getCurrentProfileRateLimitActor(adminProfile),
    actorType: 'profile',
    policyName: RATE_LIMIT_POLICY_NAMES.adminDataExport,
    route: '/admin/accounts/[userId]/export',
    scope: userId,
  });

  if (!rateLimit.ok) {
    return createRateLimitPageResponse(rateLimit);
  }

  const sensitiveAuthReadiness = await findSensitiveAuthReadinessByUserId({
    purpose: SENSITIVE_AUTH_PURPOSES.adminUserManagement,
    userId: adminProfile.userId,
  });

  if (!sensitiveAuthReadiness) {
    return createAdminExportErrorPageResponse(
      'V\u00e9rification requise',
      'Confirmez votre identit\u00e9 avec Google depuis la page utilisateur avant d\u2019exporter les donn\u00e9es.',
      403,
    );
  }

  const account = await findAdminAccountDetailById(userId);

  if (!account) {
    return createAdminExportErrorPageResponse(
      'Utilisateur introuvable',
      'Le compte demand\u00e9 n\u2019existe plus ou n\u2019est pas disponible.',
      404,
    );
  }

  const exportData = await findProfileDataExport({
    profileId: account.profile.id,
    userId: account.id,
  });

  if (!exportData) {
    return createAdminExportErrorPageResponse(
      'Donn\u00e9es introuvables',
      'Les donn\u00e9es exportables de ce compte ne sont pas disponibles.',
      404,
    );
  }

  const exportedAt = new Date();
  const filename = `patriviz-admin-export-${sanitizeExportFilenamePart(account.id)}-${exportedAt.toISOString().slice(0, 10)}.json`;

  return new NextResponse(JSON.stringify(exportData, null, 2), {
    headers: {
      ...getPrivateDataExportCacheHeaders(),
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
}

function sanitizeExportFilenamePart(value: string) {
  return value.trim().replace(/[^a-zA-Z0-9_-]/g, '-');
}

function createAdminExportErrorPageResponse(
  title: string,
  message: string,
  status: 403 | 404,
) {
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
      <p class="eyebrow">Export administrateur</p>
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
      status,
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
