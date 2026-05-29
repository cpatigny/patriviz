/**
 * @fileoverview Versioned legal document metadata used when recording global
 * and checkout-time acceptance evidence.
 */

import 'server-only';

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';

import currentLegalDocuments from '../../legal/current-documents.json';

export const LEGAL_ACCEPTANCE_RETENTION_YEARS = 5;

export const CURRENT_TERMS_VERSION = currentLegalDocuments.terms.version;
export const CURRENT_SUBSCRIPTION_TERMS_VERSION =
  currentLegalDocuments.subscriptionTerms.version;
export const CURRENT_PRIVACY_VERSION = currentLegalDocuments.privacy.version;

export const CURRENT_TERMS_ARCHIVE_PATH =
  currentLegalDocuments.terms.archivePath;
export const CURRENT_SUBSCRIPTION_TERMS_ARCHIVE_PATH =
  currentLegalDocuments.subscriptionTerms.archivePath;
export const CURRENT_PRIVACY_ARCHIVE_PATH =
  currentLegalDocuments.privacy.archivePath;

export const CURRENT_LEGAL_DOCUMENTS = {
  privacyHash: currentLegalDocuments.privacy.hash,
  privacyVersion: CURRENT_PRIVACY_VERSION,
  subscriptionTermsHash: currentLegalDocuments.subscriptionTerms.hash,
  subscriptionTermsVersion: CURRENT_SUBSCRIPTION_TERMS_VERSION,
  termsHash: currentLegalDocuments.terms.hash,
  termsVersion: CURRENT_TERMS_VERSION,
} as const;

export type LegalDocumentKind = 'privacy' | 'subscription-terms' | 'terms';

export type ArchivedLegalDocument = {
  content: string;
  path: string;
  version: string;
};

/**
 * Reads the currently published archive for a legal document.
 *
 * @param kind Legal document to load.
 * @returns UTF-8 Markdown content and version metadata.
 */
export function readCurrentArchivedLegalDocument(
  kind: LegalDocumentKind,
): ArchivedLegalDocument {
  const archivePath =
    kind === 'terms'
      ? CURRENT_TERMS_ARCHIVE_PATH
      : kind === 'subscription-terms'
        ? CURRENT_SUBSCRIPTION_TERMS_ARCHIVE_PATH
        : CURRENT_PRIVACY_ARCHIVE_PATH;
  const version =
    kind === 'terms'
      ? CURRENT_TERMS_VERSION
      : kind === 'subscription-terms'
        ? CURRENT_SUBSCRIPTION_TERMS_VERSION
        : CURRENT_PRIVACY_VERSION;

  return {
    content: readLegalArchiveBytes(kind, version).toString('utf8'),
    path: archivePath,
    version,
  };
}

/**
 * Builds the stable hash stored with each legal acceptance row.
 *
 * @param content Exact archived legal document bytes.
 * @returns SHA-256 hex digest.
 */
export function createLegalDocumentHash(content: Uint8Array) {
  return createHash('sha256').update(content).digest('hex');
}

function readLegalArchiveBytes(kind: LegalDocumentKind, version: string) {
  return readFileSync(
    path.join(process.cwd(), 'legal', 'archive', kind, `${version}.md`),
  );
}
