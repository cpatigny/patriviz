/**
 * @jest-environment node
 */

import { describe, expect, it, jest } from '@jest/globals';
import currentLegalDocuments from '../../legal/current-documents.json';

jest.mock('server-only', () => ({}));

describe('legal acceptance proof PDF', () => {
  it('creates deterministic proof metadata and PDF bytes', async () => {
    const { createLegalAcceptanceProofHash, createLegalAcceptanceProofPdf } =
      await import('./legal-acceptance-proof-pdf');
    const input = {
      acceptance: {
        acceptedAt: new Date('2026-01-01T10:00:00.000Z'),
        createdAt: new Date('2026-01-01T10:00:01.000Z'),
        deletedAccountAt: null,
        id: 'acceptance-1',
        ipHash: 'ip-hash',
        privacyHash: 'privacy-hash',
        privacyVersion: '2026-01-03',
        retentionUntil: null,
        source: 'APP_GATE',
        subscriptionTermsHash: null,
        subscriptionTermsVersion: null,
        termsHash: 'terms-hash',
        termsVersion: '2026-01-02',
        userAgent: 'Mozilla/5.0',
      },
      adminUserId: 'admin-user',
      exportedAt: new Date('2026-01-04T10:00:00.000Z'),
      target: {
        email: 'target@example.com',
        profileId: 'profile-1',
        userId: 'user-1',
      },
    } as const;

    const result = createLegalAcceptanceProofPdf(input);

    expect(result.proofHash).toBe(createLegalAcceptanceProofHash(input));
    expect(result.filename).toBe(
      'patriviz-legal-acceptance-proof-user-1-acceptance-1-2026-01-04.pdf',
    );
    expect(new TextDecoder().decode(result.bytes)).toContain('%PDF-1.4');
    expect(result.bytes.byteLength).toBeGreaterThan(500);
  });

  it('includes archive hash comparison statuses in the PDF text', async () => {
    const { createLegalAcceptanceProofPdf } =
      await import('./legal-acceptance-proof-pdf');

    const input = {
      acceptance: {
        acceptedAt: new Date('2026-01-01T10:00:00.000Z'),
        createdAt: new Date('2026-01-01T10:00:01.000Z'),
        deletedAccountAt: null,
        id: 'acceptance-current',
        ipHash: 'ip-hash',
        privacyHash: currentLegalDocuments.privacy.hash,
        privacyVersion: currentLegalDocuments.privacy.version,
        retentionUntil: null,
        source: 'CHECKOUT',
        subscriptionTermsHash: currentLegalDocuments.subscriptionTerms.hash,
        subscriptionTermsVersion:
          currentLegalDocuments.subscriptionTerms.version,
        termsHash: currentLegalDocuments.terms.hash,
        termsVersion: currentLegalDocuments.terms.version,
        userAgent: 'Mozilla/5.0',
      },
      adminUserId: 'admin-user',
      exportedAt: new Date('2026-01-04T10:00:00.000Z'),
      target: {
        email: 'target@example.com',
        profileId: 'profile-1',
        userId: 'user-1',
      },
    } as const;

    const result = createLegalAcceptanceProofPdf(input);
    const pdfText = new TextDecoder('latin1').decode(result.bytes);

    expect(pdfText).toContain('Documents v');
    expect(pdfText).toContain('HASH RECALCUL');
    expect(pdfText).toContain('CONFORME');
    expect(pdfText).not.toContain('Hash global');
    expect(pdfText).not.toContain("CONSERVATION JUSQU'AU");
    expect(pdfText).not.toContain('COMPTE SUPPRIM');
    expect(pdfText).not.toContain('non applicable');
  });

  it('includes the deletion date only for a deleted-account proof', async () => {
    const { createLegalAcceptanceProofPdf } =
      await import('./legal-acceptance-proof-pdf');

    const result = createLegalAcceptanceProofPdf({
      acceptance: {
        acceptedAt: new Date('2026-01-01T10:00:00.000Z'),
        createdAt: new Date('2026-01-01T10:00:01.000Z'),
        deletedAccountAt: new Date('2026-01-05T10:00:00.000Z'),
        id: 'acceptance-deleted',
        ipHash: null,
        privacyHash: currentLegalDocuments.privacy.hash,
        privacyVersion: currentLegalDocuments.privacy.version,
        retentionUntil: new Date('2031-01-05T10:00:00.000Z'),
        source: 'CHECKOUT',
        subscriptionTermsHash: currentLegalDocuments.subscriptionTerms.hash,
        subscriptionTermsVersion:
          currentLegalDocuments.subscriptionTerms.version,
        termsHash: currentLegalDocuments.terms.hash,
        termsVersion: currentLegalDocuments.terms.version,
        userAgent: null,
      },
      adminUserId: 'admin-user',
      exportedAt: new Date('2026-01-06T10:00:00.000Z'),
      target: {
        email: null,
        profileId: 'deleted-profile',
        userId: 'deleted-user',
      },
    });
    const pdfText = new TextDecoder('latin1').decode(result.bytes);

    expect(pdfText).toContain('2026-01-05T10:00:00.000Z');
    expect(pdfText).not.toContain('2031-01-05T10:00:00.000Z');
  });

  it('rejects archive versions that could escape their static legal directory', async () => {
    const { createLegalAcceptanceProofPdf } =
      await import('./legal-acceptance-proof-pdf');

    const result = createLegalAcceptanceProofPdf({
      acceptance: {
        acceptedAt: new Date('2026-01-01T10:00:00.000Z'),
        createdAt: new Date('2026-01-01T10:00:01.000Z'),
        deletedAccountAt: null,
        id: 'acceptance-invalid-version',
        ipHash: null,
        privacyHash: currentLegalDocuments.privacy.hash,
        privacyVersion: currentLegalDocuments.privacy.version,
        retentionUntil: null,
        source: 'APP_GATE',
        subscriptionTermsHash: null,
        subscriptionTermsVersion: null,
        termsHash: 'untrusted-hash',
        termsVersion: '../../package',
        userAgent: null,
      },
      adminUserId: 'admin-user',
      exportedAt: new Date('2026-01-04T10:00:00.000Z'),
      target: {
        email: null,
        profileId: 'profile-1',
        userId: 'user-1',
      },
    });
    const pdfText = new TextDecoder('latin1').decode(result.bytes);

    expect(pdfText).toContain('archive introuvable');
    expect(pdfText).toContain('ARCHIVE INTROUVABLE');
  });
});
