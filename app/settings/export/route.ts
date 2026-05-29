import { NextResponse } from 'next/server';

import { getPrivateDataExportCacheHeaders } from '@/lib/auth/data-export-headers';
import { findProfileDataExport } from '@/lib/auth/data-export-repository';
import { requireCurrentProfile } from '@/lib/auth/profile-runtime';
import { createHtmlStatusPageResponse } from '@/lib/http/html-status-page';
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
  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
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
  return createHtmlStatusPageResponse({
    eyebrow: 'Export de données',
    headers: getPrivateDataExportCacheHeaders(),
    message,
    status: 404,
    title,
  });
}
