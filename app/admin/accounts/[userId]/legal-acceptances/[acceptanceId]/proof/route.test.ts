/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { NextRequest } from 'next/server';

const requireAuthenticatedAdminAppUserMock = jest.fn<() => Promise<unknown>>();
const requireCurrentProfileMock =
  jest.fn<() => Promise<{ profile: { id: string }; userId: string }>>();
const findAdminAccountDetailByIdMock =
  jest.fn<(userId: string) => Promise<unknown | null>>();
const findAdminLegalAcceptanceProofByIdMock =
  jest.fn<(input: unknown) => Promise<unknown | null>>();
const recordAdminLegalAcceptanceProofExportMock =
  jest.fn<(input: unknown) => Promise<void>>();
const consumeSensitiveAuthByUserIdMock =
  jest.fn<(input: { purpose: string; userId: string }) => Promise<boolean>>();
const issueLegalAcceptanceProofDownloadTokenMock =
  jest.fn<(input: unknown) => Promise<string>>();
const consumeLegalAcceptanceProofDownloadTokenMock =
  jest.fn<(token: string) => Promise<unknown | null>>();
const createLegalAcceptanceProofHashMock =
  jest.fn<(input: unknown) => string>();
const createLegalAcceptanceProofPdfMock =
  jest.fn<(input: unknown) => unknown>();
const enforceRateLimitMock = jest.fn();

jest.mock('@/lib/auth/app-shell-runtime', () => ({
  requireAuthenticatedAdminAppUser: requireAuthenticatedAdminAppUserMock,
}));

jest.mock('@/lib/auth/profile-runtime', () => ({
  requireCurrentProfile: requireCurrentProfileMock,
}));

jest.mock('@/lib/auth/accounts-admin-repository', () => ({
  findAdminAccountDetailById: findAdminAccountDetailByIdMock,
}));

jest.mock('@/lib/auth/sensitive-auth-store', () => ({
  consumeSensitiveAuthByUserId: consumeSensitiveAuthByUserIdMock,
  SENSITIVE_AUTH_PURPOSES: {
    adminUserManagement: 'admin-user-management',
  },
}));

jest.mock('@/lib/legal/legal-acceptance-proof-pdf', () => ({
  createLegalAcceptanceProofHash: createLegalAcceptanceProofHashMock,
  createLegalAcceptanceProofPdf: createLegalAcceptanceProofPdfMock,
}));

jest.mock('@/lib/legal/legal-acceptance-proof-token-store', () => ({
  consumeLegalAcceptanceProofDownloadToken:
    consumeLegalAcceptanceProofDownloadTokenMock,
  issueLegalAcceptanceProofDownloadToken:
    issueLegalAcceptanceProofDownloadTokenMock,
}));

jest.mock('@/lib/legal/legal-acceptance-repository', () => ({
  findAdminLegalAcceptanceProofById: findAdminLegalAcceptanceProofByIdMock,
  recordAdminLegalAcceptanceProofExport:
    recordAdminLegalAcceptanceProofExportMock,
}));

jest.mock('@/lib/rate-limit/limiter', () => ({
  enforceRateLimit: enforceRateLimitMock,
}));

describe('admin legal acceptance proof route', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    requireAuthenticatedAdminAppUserMock.mockResolvedValue({
      email: 'admin@example.com',
    });
    requireCurrentProfileMock.mockResolvedValue({
      profile: { id: 'admin-profile' },
      userId: 'admin-user',
    });
    enforceRateLimitMock.mockResolvedValue({
      actorHash: 'actor-hash',
      limit: 20,
      ok: true,
      policyName: 'ADMIN_DATA_EXPORT',
      remaining: 19,
      resetAt: new Date('2026-01-01T01:00:00.000Z'),
    } as never);
    consumeSensitiveAuthByUserIdMock.mockResolvedValue(true);
    findAdminAccountDetailByIdMock.mockResolvedValue({
      email: 'target@example.com',
      id: 'target-user',
      profile: { id: 'target-profile' },
    });
    findAdminLegalAcceptanceProofByIdMock.mockResolvedValue(createAcceptance());
    issueLegalAcceptanceProofDownloadTokenMock.mockResolvedValue(
      'download-token',
    );
    createLegalAcceptanceProofHashMock.mockReturnValue('proof-hash');
    createLegalAcceptanceProofPdfMock.mockReturnValue({
      bytes: new TextEncoder().encode('%PDF-1.4 test'),
      filename: 'proof.pdf',
      proofHash: 'proof-hash',
    });
  });

  it('issues a one-time proof URL after consuming step-up auth', async () => {
    const { POST } = await import('./route');

    const response = await POST(
      createNextRequest(
        'http://localhost/admin/accounts/target-user/legal-acceptances/acceptance-1/proof',
      ),
      {
        params: Promise.resolve({
          acceptanceId: 'acceptance-1',
          userId: 'target-user',
        }),
      },
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      url: '/admin/accounts/target-user/legal-acceptances/acceptance-1/proof?token=download-token',
    });
    expect(consumeSensitiveAuthByUserIdMock).toHaveBeenCalledWith({
      purpose: 'admin-user-management',
      userId: 'admin-user',
    });
    expect(issueLegalAcceptanceProofDownloadTokenMock).toHaveBeenCalledWith({
      adminUserId: 'admin-user',
      exportedAt: expect.stringMatching(
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/,
      ),
      legalAcceptanceId: 'acceptance-1',
      targetProfileId: 'target-profile',
      targetUserId: 'target-user',
    });
    expect(recordAdminLegalAcceptanceProofExportMock).toHaveBeenCalledWith({
      adminUserId: 'admin-user',
      legalAcceptanceId: 'acceptance-1',
      proofHash: 'proof-hash',
      targetProfileId: 'target-profile',
      targetUserId: 'target-user',
    });
  });

  it('does not consume step-up auth when the legal proof is missing', async () => {
    findAdminLegalAcceptanceProofByIdMock.mockResolvedValue(null);
    const { POST } = await import('./route');

    const response = await POST(
      createNextRequest(
        'http://localhost/admin/accounts/target-user/legal-acceptances/missing-acceptance/proof',
      ),
      {
        params: Promise.resolve({
          acceptanceId: 'missing-acceptance',
          userId: 'target-user',
        }),
      },
    );

    expect(response.status).toBe(404);
    expect(consumeSensitiveAuthByUserIdMock).not.toHaveBeenCalled();
    expect(recordAdminLegalAcceptanceProofExportMock).not.toHaveBeenCalled();
  });

  it('streams a PDF proof when the download token matches', async () => {
    consumeLegalAcceptanceProofDownloadTokenMock.mockResolvedValue({
      adminUserId: 'admin-user',
      exportedAt: '2026-01-01T10:00:00.000Z',
      legalAcceptanceId: 'acceptance-1',
      targetProfileId: 'target-profile',
      targetUserId: 'target-user',
    });
    const { GET } = await import('./route');

    const response = await GET(
      createNextRequest(
        'http://localhost/admin/accounts/target-user/legal-acceptances/acceptance-1/proof?token=download-token',
      ),
      {
        params: Promise.resolve({
          acceptanceId: 'acceptance-1',
          userId: 'target-user',
        }),
      },
    );

    expect(response.status).toBe(200);
    expect(enforceRateLimitMock).toHaveBeenCalledWith({
      action: 'adminLegalAcceptanceProofExport',
      actor: 'admin-user:admin-profile',
      actorType: 'profile',
      policyName: 'ADMIN_DATA_EXPORT',
      route: '/admin/accounts/[userId]/legal-acceptances/[acceptanceId]/proof',
      scope: 'target-user',
    });
    expect(recordAdminLegalAcceptanceProofExportMock).not.toHaveBeenCalled();
    expect(response.headers.get('content-type')).toBe('application/pdf');
    expect(response.headers.get('content-disposition')).toBe(
      'attachment; filename="proof.pdf"',
    );
  });

  it('does not load proof data when the download token is invalid', async () => {
    consumeLegalAcceptanceProofDownloadTokenMock.mockResolvedValue(null);
    const { GET } = await import('./route');

    const response = await GET(
      createNextRequest(
        'http://localhost/admin/accounts/target-user/legal-acceptances/acceptance-1/proof?token=expired-token',
      ),
      {
        params: Promise.resolve({
          acceptanceId: 'acceptance-1',
          userId: 'target-user',
        }),
      },
    );

    expect(response.status).toBe(403);
    expect(findAdminAccountDetailByIdMock).not.toHaveBeenCalled();
    expect(recordAdminLegalAcceptanceProofExportMock).not.toHaveBeenCalled();
  });
});

function createAcceptance() {
  return {
    acceptedAt: new Date('2026-01-01T10:00:00.000Z'),
    createdAt: new Date('2026-01-01T10:00:01.000Z'),
    deletedAccountAt: null,
    id: 'acceptance-1',
    ipHash: 'ip-hash',
    privacyHash: 'privacy-hash',
    privacyVersion: '2026-01-01',
    retentionUntil: null,
    source: 'APP_GATE',
    subscriptionTermsHash: null,
    subscriptionTermsVersion: null,
    termsHash: 'terms-hash',
    termsVersion: '2026-01-01',
    userAgent: 'Mozilla/5.0',
  };
}

function createNextRequest(url: string) {
  return {
    headers: new Headers(),
    nextUrl: new URL(url),
    url,
  } as unknown as NextRequest;
}
