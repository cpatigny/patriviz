import { NextResponse } from 'next/server';

import { requireAuthenticatedAdminAppUser } from '@/lib/auth/app-shell-runtime';
import { findAdminAccountDetailById } from '@/lib/auth/accounts-admin-repository';
import { getPrivateDataExportCacheHeaders } from '@/lib/auth/data-export-headers';
import { findProfileDataExport } from '@/lib/auth/data-export-repository';
import { requireCurrentProfile } from '@/lib/auth/profile-runtime';
import {
  consumeSensitiveAuthByUserId,
  SENSITIVE_AUTH_PURPOSES,
} from '@/lib/auth/sensitive-auth-store';
import { createHtmlStatusPageResponse } from '@/lib/http/html-status-page';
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
    requireCurrentProfile({ enforceGlobalLegalAcceptance: true }),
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

  const sensitiveAuthConsumed = await consumeSensitiveAuthByUserId({
    purpose: SENSITIVE_AUTH_PURPOSES.adminUserManagement,
    userId: adminProfile.userId,
  });

  if (!sensitiveAuthConsumed) {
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
  return createHtmlStatusPageResponse({
    eyebrow: 'Export administrateur',
    headers: getPrivateDataExportCacheHeaders(),
    message,
    status,
    title,
  });
}
