import { NextResponse, type NextRequest } from 'next/server';

import { findAdminAccountDetailById } from '@/lib/auth/accounts-admin-repository';
import { requireAuthenticatedAdminAppUser } from '@/lib/auth/app-shell-runtime';
import { getPrivateDataExportCacheHeaders } from '@/lib/auth/data-export-headers';
import { requireCurrentProfile } from '@/lib/auth/profile-runtime';
import {
  consumeSensitiveAuthByUserId,
  SENSITIVE_AUTH_PURPOSES,
} from '@/lib/auth/sensitive-auth-store';
import { getAdminAccountLegalAcceptanceProofRoute } from '@/lib/constants/routes';
import { createHtmlStatusPageResponse } from '@/lib/http/html-status-page';
import { validateRouteHandlerSameOrigin } from '@/lib/http/same-origin';
import {
  createLegalAcceptanceProofHash,
  createLegalAcceptanceProofPdf,
  type LegalAcceptanceProofPdfInput,
} from '@/lib/legal/legal-acceptance-proof-pdf';
import {
  consumeLegalAcceptanceProofDownloadToken,
  issueLegalAcceptanceProofDownloadToken,
} from '@/lib/legal/legal-acceptance-proof-token-store';
import {
  findAdminLegalAcceptanceProofById,
  recordAdminLegalAcceptanceProofExport,
} from '@/lib/legal/legal-acceptance-repository';
import { getCurrentProfileRateLimitActor } from '@/lib/rate-limit/actions';
import { enforceRateLimit } from '@/lib/rate-limit/limiter';
import { RATE_LIMIT_POLICY_NAMES } from '@/lib/rate-limit/policies';
import { createRateLimitPageResponse } from '@/lib/rate-limit/responses';

type AdminLegalAcceptanceProofRouteContext = {
  params: Promise<{
    acceptanceId: string;
    userId: string;
  }>;
};

/**
 * Consumes admin step-up auth and issues a one-time legal proof export URL.
 *
 * @param request Incoming same-origin request.
 * @param context Dynamic route params containing target user and acceptance ids.
 * @returns JSON payload containing the short-lived download URL.
 */
export async function POST(
  request: NextRequest,
  context: AdminLegalAcceptanceProofRouteContext,
): Promise<NextResponse> {
  const sameOrigin = validateRouteHandlerSameOrigin(request);

  if (!sameOrigin.ok) {
    return NextResponse.json(
      { message: sameOrigin.message },
      { status: sameOrigin.status },
    );
  }

  const [{ acceptanceId, userId }, adminProfile] = await Promise.all([
    context.params,
    requireCurrentProfile({ enforceGlobalLegalAcceptance: true }),
    requireAuthenticatedAdminAppUser(),
  ]);
  const rateLimit = await enforceAdminLegalProofRateLimit(adminProfile, userId);

  if (!rateLimit.ok) {
    return NextResponse.json(
      { message: 'Trop de tentatives. Réessayez plus tard.' },
      {
        headers: { 'Retry-After': String(rateLimit.retryAfterSeconds) },
        status: 429,
      },
    );
  }

  const account = await findAdminAccountDetailById(userId);

  if (!account) {
    return NextResponse.json(
      { message: 'Utilisateur introuvable.' },
      { status: 404 },
    );
  }

  const acceptance = await findAdminLegalAcceptanceProofById({
    legalAcceptanceId: acceptanceId,
    targetProfileId: account.profile.id,
    targetUserId: account.id,
  });

  if (!acceptance) {
    return NextResponse.json(
      { message: 'Preuve d’acceptation introuvable.' },
      { status: 404 },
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
          'Confirmez votre identité depuis la page utilisateur avant cet export.',
      },
      { status: 403 },
    );
  }

  const exportedAt = new Date();
  const proofHash = createLegalAcceptanceProofHash({
    acceptance,
    adminUserId: adminProfile.userId,
    exportedAt,
    target: {
      email: account.email,
      profileId: account.profile.id,
      userId: account.id,
    },
  });

  await recordAdminLegalAcceptanceProofExport({
    adminUserId: adminProfile.userId,
    legalAcceptanceId: acceptance.id,
    proofHash,
    targetProfileId: account.profile.id,
    targetUserId: account.id,
  });

  const token = await issueLegalAcceptanceProofDownloadToken({
    adminUserId: adminProfile.userId,
    exportedAt: exportedAt.toISOString(),
    legalAcceptanceId: acceptance.id,
    targetProfileId: account.profile.id,
    targetUserId: account.id,
  });
  const downloadUrl = new URL(
    getAdminAccountLegalAcceptanceProofRoute(account.id, acceptance.id),
    request.url,
  );

  downloadUrl.searchParams.set('token', token);

  return NextResponse.json({
    url: `${downloadUrl.pathname}${downloadUrl.search}`,
  });
}

/**
 * Streams one legal acceptance proof as a PDF attachment when the one-time
 * token matches the admin, target user, and requested acceptance.
 *
 * @param request Incoming download request.
 * @param context Dynamic route params containing target user and acceptance ids.
 * @returns PDF export response for the requested legal acceptance proof.
 */
export async function GET(
  request: NextRequest,
  context: AdminLegalAcceptanceProofRouteContext,
): Promise<NextResponse> {
  const [{ acceptanceId, userId }, adminProfile] = await Promise.all([
    context.params,
    requireCurrentProfile({ enforceGlobalLegalAcceptance: true }),
    requireAuthenticatedAdminAppUser(),
  ]);
  const rateLimit = await enforceAdminLegalProofRateLimit(adminProfile, userId);

  if (!rateLimit.ok) {
    return createRateLimitPageResponse(rateLimit);
  }

  const token = request.nextUrl.searchParams.get('token');

  if (!token) {
    return createAdminLegalProofErrorPageResponse(
      'Vérification requise',
      'Lancez l’export depuis la page utilisateur avant de télécharger la preuve.',
      403,
    );
  }

  const grant = await consumeLegalAcceptanceProofDownloadToken(token);

  if (
    !grant ||
    grant.adminUserId !== adminProfile.userId ||
    grant.legalAcceptanceId !== acceptanceId ||
    grant.targetUserId !== userId
  ) {
    return createAdminLegalProofErrorPageResponse(
      'Lien expiré',
      'Relancez l’export depuis la page utilisateur pour obtenir un nouveau lien de téléchargement.',
      403,
    );
  }

  const exportedAt = new Date(grant.exportedAt);

  if (Number.isNaN(exportedAt.getTime())) {
    return createAdminLegalProofErrorPageResponse(
      'Lien expiré',
      'Relancez l’export depuis la page utilisateur pour obtenir un nouveau lien de téléchargement.',
      403,
    );
  }

  const account = await findAdminAccountDetailById(userId);

  if (!account || account.profile.id !== grant.targetProfileId) {
    return createAdminLegalProofErrorPageResponse(
      'Utilisateur introuvable',
      'Le compte demande n’existe plus ou n’est pas disponible.',
      404,
    );
  }

  const acceptance = await findAdminLegalAcceptanceProofById({
    legalAcceptanceId: acceptanceId,
    targetProfileId: account.profile.id,
    targetUserId: account.id,
  });

  if (!acceptance) {
    return createAdminLegalProofErrorPageResponse(
      'Preuve introuvable',
      'Aucune acceptation légale ne correspond à ce compte.',
      404,
    );
  }

  const pdf = createLegalAcceptanceProofPdf({
    acceptance,
    adminUserId: adminProfile.userId,
    exportedAt,
    target: {
      email: account.email,
      profileId: account.profile.id,
      userId: account.id,
    },
  } satisfies LegalAcceptanceProofPdfInput);

  const pdfBody = new ArrayBuffer(pdf.bytes.byteLength);

  new Uint8Array(pdfBody).set(pdf.bytes);

  return new NextResponse(pdfBody, {
    headers: {
      ...getPrivateDataExportCacheHeaders(),
      'Content-Disposition': `attachment; filename="${pdf.filename}"`,
      'Content-Type': 'application/pdf',
    },
  });
}

function enforceAdminLegalProofRateLimit(
  currentProfile: { profile: { id: string }; userId: string },
  userId: string,
) {
  return enforceRateLimit({
    action: 'adminLegalAcceptanceProofExport',
    actor: getCurrentProfileRateLimitActor(currentProfile),
    actorType: 'profile',
    policyName: RATE_LIMIT_POLICY_NAMES.adminDataExport,
    route: '/admin/accounts/[userId]/legal-acceptances/[acceptanceId]/proof',
    scope: userId,
  });
}

function createAdminLegalProofErrorPageResponse(
  title: string,
  message: string,
  status: 403 | 404,
) {
  return createHtmlStatusPageResponse({
    eyebrow: 'Preuve légale',
    headers: getPrivateDataExportCacheHeaders(),
    message,
    status,
    title,
  });
}
