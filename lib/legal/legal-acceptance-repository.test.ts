/**
 * @jest-environment node
 */

import { describe, expect, it, jest, beforeEach } from '@jest/globals';
import { createHmac } from 'node:crypto';

jest.mock('server-only', () => ({}));

type CreateMock = (args: unknown) => Promise<unknown>;
type DeleteManyMock = (args: unknown) => Promise<{ count: number }>;
type FindManyMock = (args: unknown) => Promise<Array<{ id: string }>>;
type FindFirstMock = (args: unknown) => Promise<unknown>;
type FindUniqueMock = (args: unknown) => Promise<unknown>;
type TransactionMock = (
  callback: (client: {
    legalAcceptance: typeof legalAcceptanceMock;
  }) => unknown,
) => Promise<unknown>;
type UpdateManyMock = (args: unknown) => Promise<{ count: number }>;

const legalAcceptanceMock = {
  create: jest.fn() as jest.MockedFunction<CreateMock>,
  deleteMany: jest.fn() as jest.MockedFunction<DeleteManyMock>,
  findFirst: jest.fn() as jest.MockedFunction<FindFirstMock>,
  findMany: jest.fn() as jest.MockedFunction<FindManyMock>,
  findUnique: jest.fn() as jest.MockedFunction<FindUniqueMock>,
  updateMany: jest.fn() as jest.MockedFunction<UpdateManyMock>,
};
const adminLegalAcceptanceProofExportMock = {
  create: jest.fn() as jest.MockedFunction<CreateMock>,
};

jest.mock('@/lib/prisma', () => ({
  prisma: {
    $transaction: jest.fn(
      async (
        callback: (client: {
          legalAcceptance: typeof legalAcceptanceMock;
        }) => unknown,
      ) => callback({ legalAcceptance: legalAcceptanceMock }),
    ) as jest.MockedFunction<TransactionMock>,
    adminLegalAcceptanceProofExport: adminLegalAcceptanceProofExportMock,
    legalAcceptance: legalAcceptanceMock,
  },
}));

jest.mock('@/lib/config/server-env', () => ({
  getServerEnv: () => ({
    LEGAL_AUDIT_SECRET: 'test-legal-audit-secret-with-enough-length',
  }),
}));

describe('legal acceptance repository', () => {
  beforeEach(() => {
    legalAcceptanceMock.create.mockReset();
    legalAcceptanceMock.deleteMany.mockReset();
    legalAcceptanceMock.findFirst.mockReset();
    legalAcceptanceMock.findMany.mockReset();
    legalAcceptanceMock.findUnique.mockReset();
    legalAcceptanceMock.updateMany.mockReset();
    adminLegalAcceptanceProofExportMock.create.mockReset();
  });

  it('lists admin legal acceptance proofs for the target subject only', async () => {
    const { findAdminLegalAcceptancesBySubject } =
      await import('./legal-acceptance-repository');

    legalAcceptanceMock.findMany.mockResolvedValue([{ id: 'acceptance-1' }]);

    await findAdminLegalAcceptancesBySubject({
      profileId: 'profile-1',
      userId: 'user-1',
    });

    expect(legalAcceptanceMock.findMany).toHaveBeenCalledWith({
      orderBy: { acceptedAt: 'desc' },
      select: expect.objectContaining({
        id: true,
        ipHash: true,
        userAgent: true,
      }),
      where: {
        OR: [{ profileId: 'profile-1' }, { userId: 'user-1' }],
      },
    });
  });

  it('loads one admin legal acceptance proof by id and target subject', async () => {
    const { findAdminLegalAcceptanceProofById } =
      await import('./legal-acceptance-repository');

    legalAcceptanceMock.findFirst.mockResolvedValue({ id: 'acceptance-1' });

    await findAdminLegalAcceptanceProofById({
      legalAcceptanceId: 'acceptance-1',
      targetProfileId: 'profile-1',
      targetUserId: 'user-1',
    });

    expect(legalAcceptanceMock.findFirst).toHaveBeenCalledWith({
      select: expect.objectContaining({
        id: true,
        ipHash: true,
        userAgent: true,
      }),
      where: {
        id: 'acceptance-1',
        OR: [{ profileId: 'profile-1' }, { userId: 'user-1' }],
      },
    });
  });

  it('records admin legal proof exports for audit', async () => {
    const { recordAdminLegalAcceptanceProofExport } =
      await import('./legal-acceptance-repository');

    await recordAdminLegalAcceptanceProofExport({
      adminUserId: 'admin-user',
      legalAcceptanceId: 'acceptance-1',
      proofHash: 'proof-hash',
      targetProfileId: 'profile-1',
      targetUserId: 'user-1',
    });

    expect(adminLegalAcceptanceProofExportMock.create).toHaveBeenCalledWith({
      data: {
        adminUserId: 'admin-user',
        legalAcceptanceId: 'acceptance-1',
        proofHash: 'proof-hash',
        targetProfileId: 'profile-1',
        targetUserId: 'user-1',
      },
    });
  });

  it('looks up current app-wide acceptance without subscription terms', async () => {
    const { CURRENT_LEGAL_DOCUMENTS } = await import('./legal-documents');
    const { findCurrentAppLegalAcceptance } =
      await import('./legal-acceptance-repository');

    legalAcceptanceMock.findFirst.mockResolvedValue(null);

    await findCurrentAppLegalAcceptance({
      profileId: 'profile-1',
      userId: 'user-1',
    });

    expect(legalAcceptanceMock.findFirst).toHaveBeenCalledWith({
      orderBy: { acceptedAt: 'desc' },
      select: expect.any(Object),
      where: expect.objectContaining({
        privacyHash: CURRENT_LEGAL_DOCUMENTS.privacyHash,
        privacyVersion: CURRENT_LEGAL_DOCUMENTS.privacyVersion,
        source: 'APP_GATE',
        subjectHash: createHmac(
          'sha256',
          'test-legal-audit-secret-with-enough-length',
        )
          .update('user-1')
          .digest('hex'),
        subscriptionTermsHash: null,
        subscriptionTermsVersion: null,
        termsHash: CURRENT_LEGAL_DOCUMENTS.termsHash,
        termsVersion: CURRENT_LEGAL_DOCUMENTS.termsVersion,
      }),
    });
  });

  it('treats any app-wide CGU or privacy version change as missing current app acceptance', async () => {
    const { findAppLegalAcceptanceStatus } =
      await import('./legal-acceptance-repository');

    legalAcceptanceMock.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ acceptedAt: new Date('2026-05-28T10:00:00Z') });

    await expect(
      findAppLegalAcceptanceStatus({
        profileId: 'profile-1',
        userId: 'user-1',
      }),
    ).resolves.toEqual({
      currentAcceptance: null,
      hasPriorAcceptance: true,
    });
    expect(legalAcceptanceMock.findFirst).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        where: expect.objectContaining({
          privacyHash: expect.any(String),
          privacyVersion: expect.any(String),
          subscriptionTermsHash: null,
          subscriptionTermsVersion: null,
          termsHash: expect.any(String),
          termsVersion: expect.any(String),
        }),
      }),
    );
    expect(legalAcceptanceMock.findFirst).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        where: expect.not.objectContaining({
          privacyHash: expect.any(String),
          privacyVersion: expect.any(String),
          termsHash: expect.any(String),
          termsVersion: expect.any(String),
        }),
      }),
    );
  });

  it('reports app-wide acceptance status with prior history', async () => {
    const { findAppLegalAcceptanceStatus } =
      await import('./legal-acceptance-repository');
    const currentAcceptance = { acceptedAt: new Date('2026-05-29T10:00:00Z') };

    legalAcceptanceMock.findFirst
      .mockResolvedValueOnce(currentAcceptance)
      .mockResolvedValueOnce({ acceptedAt: new Date('2026-05-28T10:00:00Z') });

    await expect(
      findAppLegalAcceptanceStatus({
        profileId: 'profile-1',
        userId: 'user-1',
      }),
    ).resolves.toEqual({
      currentAcceptance,
      hasPriorAcceptance: true,
    });
    expect(legalAcceptanceMock.findFirst).toHaveBeenCalledTimes(2);
  });

  it('looks up current acceptance using an HMAC subject hash', async () => {
    const { CURRENT_LEGAL_DOCUMENTS } = await import('./legal-documents');
    const { findCurrentLegalAcceptance } =
      await import('./legal-acceptance-repository');

    legalAcceptanceMock.findUnique.mockResolvedValue(null);

    await findCurrentLegalAcceptance({
      profileId: 'profile-1',
      userId: 'user-1',
    });

    expect(legalAcceptanceMock.findUnique).toHaveBeenCalledWith({
      select: expect.any(Object),
      where: {
        subjectHash_source_termsVersion_subscriptionTermsVersion_privacyVersion_termsHash_subscriptionTermsHash_privacyHash:
          expect.objectContaining({
            privacyHash: CURRENT_LEGAL_DOCUMENTS.privacyHash,
            privacyVersion: CURRENT_LEGAL_DOCUMENTS.privacyVersion,
            source: 'CHECKOUT',
            subjectHash: createHmac(
              'sha256',
              'test-legal-audit-secret-with-enough-length',
            )
              .update('user-1')
              .digest('hex'),
            subscriptionTermsHash:
              CURRENT_LEGAL_DOCUMENTS.subscriptionTermsHash,
            subscriptionTermsVersion:
              CURRENT_LEGAL_DOCUMENTS.subscriptionTermsVersion,
            termsHash: CURRENT_LEGAL_DOCUMENTS.termsHash,
            termsVersion: CURRENT_LEGAL_DOCUMENTS.termsVersion,
          }),
      },
    });
  });

  it('treats any checkout CGU, privacy, or subscription terms version change as missing current checkout acceptance', async () => {
    const { findCheckoutLegalAcceptanceStatus } =
      await import('./legal-acceptance-repository');

    legalAcceptanceMock.findUnique.mockResolvedValue(null);
    legalAcceptanceMock.findFirst.mockResolvedValue({
      acceptedAt: new Date('2026-05-28T10:00:00Z'),
    });

    await expect(
      findCheckoutLegalAcceptanceStatus({
        profileId: 'profile-1',
        userId: 'user-1',
      }),
    ).resolves.toEqual({
      currentAcceptance: null,
      hasPriorAcceptance: true,
    });
    expect(legalAcceptanceMock.findUnique).toHaveBeenCalledWith({
      select: expect.any(Object),
      where: {
        subjectHash_source_termsVersion_subscriptionTermsVersion_privacyVersion_termsHash_subscriptionTermsHash_privacyHash:
          expect.objectContaining({
            privacyHash: expect.any(String),
            privacyVersion: expect.any(String),
            subscriptionTermsHash: expect.any(String),
            subscriptionTermsVersion: expect.any(String),
            termsHash: expect.any(String),
            termsVersion: expect.any(String),
          }),
      },
    });
    expect(legalAcceptanceMock.findFirst).toHaveBeenCalledWith({
      orderBy: { acceptedAt: 'desc' },
      select: { acceptedAt: true },
      where: expect.objectContaining({
        source: 'CHECKOUT',
        subscriptionTermsHash: { not: null },
        subscriptionTermsVersion: { not: null },
      }),
    });
  });

  it('records current legal acceptance as a new row', async () => {
    const acceptedAt = new Date('2026-05-29T10:00:00.000Z');
    const { CURRENT_LEGAL_DOCUMENTS } = await import('./legal-documents');
    const { recordCurrentLegalAcceptance } =
      await import('./legal-acceptance-repository');

    legalAcceptanceMock.create.mockResolvedValue({
      acceptedAt,
      privacyHash: CURRENT_LEGAL_DOCUMENTS.privacyHash,
      privacyVersion: CURRENT_LEGAL_DOCUMENTS.privacyVersion,
      source: 'CHECKOUT',
      subscriptionTermsHash: CURRENT_LEGAL_DOCUMENTS.subscriptionTermsHash,
      subscriptionTermsVersion:
        CURRENT_LEGAL_DOCUMENTS.subscriptionTermsVersion,
      termsHash: CURRENT_LEGAL_DOCUMENTS.termsHash,
      termsVersion: CURRENT_LEGAL_DOCUMENTS.termsVersion,
    });

    await expect(
      recordCurrentLegalAcceptance({
        acceptedAt,
        profileId: 'profile-1',
        userId: 'user-1',
      }),
    ).resolves.toMatchObject({ acceptedAt, source: 'CHECKOUT' });
    expect(legalAcceptanceMock.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        acceptedAt,
        profileId: 'profile-1',
        source: 'CHECKOUT',
        subscriptionTermsHash: CURRENT_LEGAL_DOCUMENTS.subscriptionTermsHash,
        subscriptionTermsVersion:
          CURRENT_LEGAL_DOCUMENTS.subscriptionTermsVersion,
        userId: 'user-1',
      }),
      select: expect.any(Object),
    });
  });

  it('records current app-wide acceptance without subscription terms', async () => {
    const acceptedAt = new Date('2026-05-29T10:00:00.000Z');
    const { CURRENT_LEGAL_DOCUMENTS } = await import('./legal-documents');
    const { recordCurrentAppLegalAcceptance } =
      await import('./legal-acceptance-repository');

    legalAcceptanceMock.create.mockResolvedValue({
      acceptedAt,
      privacyHash: CURRENT_LEGAL_DOCUMENTS.privacyHash,
      privacyVersion: CURRENT_LEGAL_DOCUMENTS.privacyVersion,
      source: 'APP_GATE',
      subscriptionTermsHash: null,
      subscriptionTermsVersion: null,
      termsHash: CURRENT_LEGAL_DOCUMENTS.termsHash,
      termsVersion: CURRENT_LEGAL_DOCUMENTS.termsVersion,
    });

    await expect(
      recordCurrentAppLegalAcceptance({
        acceptedAt,
        profileId: 'profile-1',
        userId: 'user-1',
      }),
    ).resolves.toMatchObject({ acceptedAt, source: 'APP_GATE' });
    expect(legalAcceptanceMock.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        acceptedAt,
        profileId: 'profile-1',
        source: 'APP_GATE',
        subscriptionTermsHash: null,
        subscriptionTermsVersion: null,
        userId: 'user-1',
      }),
      select: expect.any(Object),
    });
  });

  it('returns the existing row when concurrent creation already inserted it', async () => {
    const acceptedAt = new Date('2026-05-29T10:00:00.000Z');
    const { CURRENT_LEGAL_DOCUMENTS } = await import('./legal-documents');
    const { recordCurrentLegalAcceptance } =
      await import('./legal-acceptance-repository');

    legalAcceptanceMock.create.mockRejectedValue({ code: 'P2002' });
    legalAcceptanceMock.findUnique.mockResolvedValue({
      acceptedAt,
      privacyHash: CURRENT_LEGAL_DOCUMENTS.privacyHash,
      privacyVersion: CURRENT_LEGAL_DOCUMENTS.privacyVersion,
      source: 'CHECKOUT',
      subscriptionTermsHash: CURRENT_LEGAL_DOCUMENTS.subscriptionTermsHash,
      subscriptionTermsVersion:
        CURRENT_LEGAL_DOCUMENTS.subscriptionTermsVersion,
      termsHash: CURRENT_LEGAL_DOCUMENTS.termsHash,
      termsVersion: CURRENT_LEGAL_DOCUMENTS.termsVersion,
    });

    await expect(
      recordCurrentLegalAcceptance({
        profileId: 'profile-1',
        userId: 'user-1',
      }),
    ).resolves.toMatchObject({ acceptedAt, source: 'CHECKOUT' });
    expect(legalAcceptanceMock.findUnique).toHaveBeenCalledTimes(1);
  });

  it('reports checkout acceptance status with prior subscription terms history', async () => {
    const { findCheckoutLegalAcceptanceStatus } =
      await import('./legal-acceptance-repository');
    const currentAcceptance = { acceptedAt: new Date('2026-05-29T10:00:00Z') };

    legalAcceptanceMock.findUnique.mockResolvedValue(currentAcceptance);
    legalAcceptanceMock.findFirst.mockResolvedValue({
      acceptedAt: new Date('2026-05-28T10:00:00Z'),
    });

    await expect(
      findCheckoutLegalAcceptanceStatus({
        profileId: 'profile-1',
        userId: 'user-1',
      }),
    ).resolves.toEqual({
      currentAcceptance,
      hasPriorAcceptance: true,
    });
    expect(legalAcceptanceMock.findFirst).toHaveBeenCalledWith({
      orderBy: { acceptedAt: 'desc' },
      select: { acceptedAt: true },
      where: expect.objectContaining({
        source: 'CHECKOUT',
        subscriptionTermsHash: { not: null },
        subscriptionTermsVersion: { not: null },
      }),
    });
  });

  it('pseudonymizes deleted account links and sets the retention deadline', async () => {
    const deletedAt = new Date('2026-05-29T10:00:00.000Z');
    const { anonymizeLegalAcceptancesForDeletedAccountInTransaction } =
      await import('./legal-acceptance-repository');

    legalAcceptanceMock.updateMany.mockResolvedValue({ count: 2 });

    await expect(
      anonymizeLegalAcceptancesForDeletedAccountInTransaction(
        {
          legalAcceptance: legalAcceptanceMock,
        } as never,
        {
          deletedAt,
          profileId: 'profile-1',
          userId: 'user-1',
        },
      ),
    ).resolves.toBe(2);
    expect(legalAcceptanceMock.updateMany).toHaveBeenCalledWith({
      data: expect.objectContaining({
        deletedAccountAt: deletedAt,
        ipHash: null,
        profileId: null,
        retentionUntil: new Date('2031-05-29T10:00:00.000Z'),
        userAgent: null,
        userId: null,
      }),
      where: expect.any(Object),
    });
  });

  it('purges expired legal acceptances in a bounded id batch', async () => {
    const { purgeExpiredLegalAcceptances } =
      await import('./legal-acceptance-repository');

    legalAcceptanceMock.findMany.mockResolvedValue([
      { id: 'acceptance-1' },
      { id: 'acceptance-2' },
    ]);
    legalAcceptanceMock.deleteMany.mockResolvedValue({ count: 2 });

    await expect(
      purgeExpiredLegalAcceptances({
        now: new Date('2031-05-30T00:00:00.000Z'),
        take: 500,
      }),
    ).resolves.toEqual({ deletedAcceptances: 2 });
    expect(legalAcceptanceMock.findMany).toHaveBeenCalledWith({
      orderBy: { retentionUntil: 'asc' },
      select: { id: true },
      take: 500,
      where: {
        retentionUntil: {
          lt: new Date('2031-05-30T00:00:00.000Z'),
        },
      },
    });
    expect(legalAcceptanceMock.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: ['acceptance-1', 'acceptance-2'] } },
    });
  });
});
