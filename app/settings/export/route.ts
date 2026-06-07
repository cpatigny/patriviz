import { NextResponse, type NextRequest } from 'next/server';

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
import { APP_ROUTES } from '@/lib/constants/routes';
import { createHtmlStatusPageResponse } from '@/lib/http/html-status-page';
import { validateRouteHandlerSameOrigin } from '@/lib/http/same-origin';
import { getCurrentProfileRateLimitActor } from '@/lib/rate-limit/actions';
import { enforceRateLimit } from '@/lib/rate-limit/limiter';
import { RATE_LIMIT_POLICY_NAMES } from '@/lib/rate-limit/policies';
import { createRateLimitPageResponse } from '@/lib/rate-limit/responses';

/**
 * Consumes export step-up auth and issues a one-time download URL.
 *
 * @param request Incoming same-origin request.
 * @returns JSON payload containing the short-lived download URL.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const sameOrigin = validateRouteHandlerSameOrigin(request);

  if (!sameOrigin.ok) {
    return NextResponse.json(
      { message: sameOrigin.message },
      { status: sameOrigin.status },
    );
  }

  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const rateLimit = await enforceDataExportRateLimit(currentProfile);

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
    purpose: SENSITIVE_AUTH_PURPOSES.dataExport,
    userId: currentProfile.userId,
  });

  if (!sensitiveAuthConsumed) {
    return NextResponse.json(
      { message: 'Confirmez votre identite avant de telecharger vos donnees.' },
      { status: 403 },
    );
  }

  const token = await issueDataExportDownloadToken({
    kind: 'self',
    profileId: currentProfile.profile.id,
    userId: currentProfile.userId,
  });
  const downloadUrl = new URL(APP_ROUTES.settingsDataExport, request.url);

  downloadUrl.searchParams.set('token', token);

  return NextResponse.json({
    url: `${downloadUrl.pathname}${downloadUrl.search}`,
  });
}

/**
 * Streams the current user's Patriviz data as a JSON attachment when the
 * one-time download token matches the authenticated profile.
 *
 * @param request Incoming download request.
 * @returns JSON export response for the authenticated profile.
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const rateLimit = await enforceDataExportRateLimit(currentProfile);

  if (!rateLimit.ok) {
    return createRateLimitPageResponse(rateLimit);
  }

  const token = request.nextUrl.searchParams.get('token');

  if (!token) {
    return createSettingsExportErrorPageResponse(
      'V\u00e9rification requise',
      'Lancez l\u2019export depuis la page compte avant de t\u00e9l\u00e9charger vos donn\u00e9es.',
      403,
    );
  }

  const grant = await consumeDataExportDownloadToken(token);

  if (
    !grant ||
    grant.kind !== 'self' ||
    grant.profileId !== currentProfile.profile.id ||
    grant.userId !== currentProfile.userId
  ) {
    return createSettingsExportErrorPageResponse(
      'Lien expir\u00e9',
      'Relancez l\u2019export depuis la page compte pour obtenir un nouveau lien de t\u00e9l\u00e9chargement.',
      403,
    );
  }

  const exportData = await findProfileDataExport({
    profileId: currentProfile.profile.id,
    userId: currentProfile.userId,
  });

  if (!exportData) {
    return createSettingsExportErrorPageResponse(
      'Donn\u00e9es introuvables',
      'Les donn\u00e9es exportables de votre compte ne sont pas disponibles.',
      404,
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

function createSettingsExportErrorPageResponse(
  title: string,
  message: string,
  status: 403 | 404,
) {
  return createHtmlStatusPageResponse({
    eyebrow: 'Export de donnees',
    headers: getPrivateDataExportCacheHeaders(),
    message,
    status,
    title,
  });
}

function enforceDataExportRateLimit(currentProfile: {
  profile: { id: string };
  userId: string;
}) {
  return enforceRateLimit({
    actor: getCurrentProfileRateLimitActor(currentProfile),
    actorType: 'profile',
    policyName: RATE_LIMIT_POLICY_NAMES.dataExport,
    route: APP_ROUTES.settingsDataExport,
  });
}
