/**
 * @jest-environment node
 */

import { describe, expect, it, jest, beforeEach } from '@jest/globals';
import { createHmac } from 'node:crypto';

jest.mock('server-only', () => ({}));

type CreateMock = (args: unknown) => Promise<unknown>;
type FindUniqueMock = (args: unknown) => Promise<unknown>;
type UpdateManyMock = (args: unknown) => Promise<{ count: number }>;

const legalAcceptanceMock = {
  create: jest.fn() as jest.MockedFunction<CreateMock>,
  findUnique: jest.fn() as jest.MockedFunction<FindUniqueMock>,
  updateMany: jest.fn() as jest.MockedFunction<UpdateManyMock>,
};

jest.mock('@/lib/prisma', () => ({
  prisma: {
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
    legalAcceptanceMock.findUnique.mockReset();
    legalAcceptanceMock.updateMany.mockReset();
  });

  it('looks up current acceptance using an HMAC subject hash', async () => {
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
        subjectHash_source_termsVersion_privacyVersion_termsHash_privacyHash:
          expect.objectContaining({
            subjectHash: createHmac(
              'sha256',
              'test-legal-audit-secret-with-enough-length',
            )
              .update('user-1')
              .digest('hex'),
          }),
      },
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
});
