import { NextResponse, type NextRequest } from 'next/server';

import { findAdminAccountDetailById } from '@/lib/auth/accounts-admin-repository';
import { requireAuthenticatedAdminAppUser } from '@/lib/auth/app-shell-runtime';
import { getPrivateDataExportCacheHeaders } from '@/lib/auth/data-export-headers';
import { findProfileDataExport } from '@/lib/auth/data-export-repository';
import {
  consumeDataExportDownloadToken,
  issueDataExportDownloadToken,
} from '@/lib/auth/data-export-token-store';
import { requireCurrentProfile } from '@/lib/auth/profile-runtime';
import {
  consumeSensitiveAuthByUserId,
  SENSITIVE_AUTH_PURPOSES,
} from '@/lib/auth/sensitive-auth-store';
import { getAdminAccountExportRoute } from '@/lib/constants/routes';
import { createHtmlStatusPageResponse } from '@/lib/http/html-status-page';
import { validateRouteHandlerSameOrigin } from '@/lib/http/same-origin';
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
 * Consumes admin step-up auth and issues a one-time target-user export URL.
 *
 * @param request Incoming same-origin request.
 * @param context Dynamic route params containing the target user id.
 * @returns JSON payload containing the short-lived download URL.
 */
export async function POST(
  request: NextRequest,
  context: AdminAccountExportRouteContext,
): Promise<NextResponse> {
  const sameOrigin = validateRouteHandlerSameOrigin(request);

  if (!sameOrigin.ok) {
    return NextResponse.json(
      { message: sameOrigin.message },
      { status: sameOrigin.status },
    );
  }

  const [{ userId }, adminProfile] = await Promise.all([
    context.params,
    requireCurrentProfile({ enforceGlobalLegalAcceptance: true }),
    requireAuthenticatedAdminAppUser(),
  ]);
  const rateLimit = await enforceAdminDataExportRateLimit(adminProfile, userId);

  if (!rateLimit.ok) {
    return NextResponse.json(
      { message: 'Trop de tentatives. Reessayez plus tard.' },
      {
        headers: { 'Retry-After': String(rateLimit.retryAfterSeconds) },
        status: 429,
      },
    );
  }

  const sensitiveAuthConsumed = await consumeSensitiveAuthByUserId({
    purpose: SENSITIVE_AUTH_PURPOSES.adminUserManagement,
    userId: adminProfile.userId,
  });

  if (!sensitiveAuthConsumed) {
    return NextResponse.json(
      {
        message:
          'Confirmez votre identite depuis la page utilisateur avant cet export.',
      },
      { status: 403 },
    );
  }

  const account = await findAdminAccountDetailById(userId);

  if (!account) {
    return NextResponse.json(
      { message: 'Utilisateur introuvable.' },
      { status: 404 },
    );
  }

  const token = await issueDataExportDownloadToken({
    adminUserId: adminProfile.userId,
    kind: 'admin',
    targetProfileId: account.profile.id,
    targetUserId: account.id,
  });
  const downloadUrl = new URL(
    getAdminAccountExportRoute(account.id),
    request.url,
  );

  downloadUrl.searchParams.set('token', token);

  return NextResponse.json({
    url: `${downloadUrl.pathname}${downloadUrl.search}`,
  });
}

/**
 * Streams one target user's Patriviz data as a JSON attachment for admin
 * privacy operations when the one-time token matches the admin and target.
 *
 * @param request Incoming download request.
 * @param context Dynamic route params containing the target user id.
 * @returns JSON export response for the requested active user.
 */
export async function GET(
  request: NextRequest,
  context: AdminAccountExportRouteContext,
): Promise<NextResponse> {
  const [{ userId }, adminProfile] = await Promise.all([
    context.params,
    requireCurrentProfile({ enforceGlobalLegalAcceptance: true }),
    requireAuthenticatedAdminAppUser(),
  ]);
  const rateLimit = await enforceAdminDataExportRateLimit(adminProfile, userId);

  if (!rateLimit.ok) {
    return createRateLimitPageResponse(rateLimit);
  }

  const token = request.nextUrl.searchParams.get('token');

  if (!token) {
    return createAdminExportErrorPageResponse(
      'V\u00e9rification requise',
      'Lancez l\u2019export depuis la page utilisateur avant de t\u00e9l\u00e9charger les donn\u00e9es.',
      403,
    );
  }

  const grant = await consumeDataExportDownloadToken(token);

  if (
    !grant ||
    grant.kind !== 'admin' ||
    grant.adminUserId !== adminProfile.userId ||
    grant.targetUserId !== userId
  ) {
    return createAdminExportErrorPageResponse(
      'Lien expir\u00e9',
      'Relancez l\u2019export depuis la page utilisateur pour obtenir un nouveau lien de t\u00e9l\u00e9chargement.',
      403,
    );
  }

  const account = await findAdminAccountDetailById(userId);

  if (!account || account.profile.id !== grant.targetProfileId) {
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

function enforceAdminDataExportRateLimit(
  currentProfile: { profile: { id: string }; userId: string },
  userId: string,
) {
  return enforceRateLimit({
    action: 'adminAccountDataExport',
    actor: getCurrentProfileRateLimitActor(currentProfile),
    actorType: 'profile',
    policyName: RATE_LIMIT_POLICY_NAMES.adminDataExport,
    route: '/admin/accounts/[userId]/export',
    scope: userId,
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
