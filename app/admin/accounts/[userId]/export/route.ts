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
import { createRateLimitResponse } from '@/lib/rate-limit/responses';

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
    policyName: RATE_LIMIT_POLICY_NAMES.dataExport,
    route: '/admin/accounts/[userId]/export',
    scope: userId,
  });

  if (!rateLimit.ok) {
    return createRateLimitResponse(rateLimit);
  }

  const sensitiveAuthReadiness = await findSensitiveAuthReadinessByUserId({
    purpose: SENSITIVE_AUTH_PURPOSES.adminUserManagement,
    userId: adminProfile.userId,
  });

  if (!sensitiveAuthReadiness) {
    return NextResponse.json(
      {
        message:
          'Confirmez votre identit\u00e9 avec Google avant d\u2019exporter les donn\u00e9es utilisateur.',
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

  const exportData = await findProfileDataExport({
    profileId: account.profile.id,
    userId: account.id,
  });

  if (!exportData) {
    return NextResponse.json(
      { message: 'Données introuvables.' },
      { status: 404 },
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
