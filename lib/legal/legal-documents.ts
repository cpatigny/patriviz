/**
 * @fileoverview Versioned legal document metadata used when recording
 * checkout-time acceptance evidence.
 */

import 'server-only';

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';

export const LEGAL_ACCEPTANCE_RETENTION_YEARS = 5;

export const CURRENT_TERMS_VERSION = '2026-05-29';
export const CURRENT_PRIVACY_VERSION = '2026-05-29';

export const CURRENT_TERMS_ARCHIVE_PATH = `legal/archive/terms/${CURRENT_TERMS_VERSION}.md`;
export const CURRENT_PRIVACY_ARCHIVE_PATH = `legal/archive/privacy/${CURRENT_PRIVACY_VERSION}.md`;

export const CURRENT_LEGAL_DOCUMENTS = {
  privacyHash: createLegalDocumentHash(
    readLegalArchiveBytes(CURRENT_PRIVACY_ARCHIVE_PATH),
  ),
  privacyVersion: CURRENT_PRIVACY_VERSION,
  termsHash: createLegalDocumentHash(
    readLegalArchiveBytes(CURRENT_TERMS_ARCHIVE_PATH),
  ),
  termsVersion: CURRENT_TERMS_VERSION,
} as const;

export type LegalDocumentKind = 'privacy' | 'terms';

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
      : CURRENT_PRIVACY_ARCHIVE_PATH;

  return {
    content: readLegalArchiveBytes(archivePath).toString('utf8'),
    path: archivePath,
    version: kind === 'terms' ? CURRENT_TERMS_VERSION : CURRENT_PRIVACY_VERSION,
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

function readLegalArchiveBytes(archivePath: string) {
  return readFileSync(path.join(process.cwd(), archivePath));
}
