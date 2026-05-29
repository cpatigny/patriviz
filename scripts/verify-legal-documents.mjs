import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const LEGAL_DOCUMENTS = [
  { archiveDirectory: 'terms', metadataKey: 'terms' },
  {
    archiveDirectory: 'subscription-terms',
    metadataKey: 'subscriptionTerms',
  },
  { archiveDirectory: 'privacy', metadataKey: 'privacy' },
];
const DEFAULT_METADATA_PATH = path.join('legal', 'current-documents.json');

/**
 * Computes the SHA-256 digest of exact file bytes.
 *
 * @param {Buffer} bytes Exact file bytes.
 * @returns {string} Hex-encoded SHA-256 digest.
 */
export function sha256Hex(bytes) {
  return crypto.createHash('sha256').update(bytes).digest('hex');
}

/**
 * Verifies that current legal metadata matches the archived Markdown files.
 *
 * @param {{ metadataPath?: string; rootDir?: string }} [options] Verification options.
 * @returns {{ errors: string[] }} Verification result.
 */
export function verifyLegalDocuments(options = {}) {
  const rootDir = options.rootDir ?? process.cwd();
  const metadataPath = options.metadataPath ?? DEFAULT_METADATA_PATH;
  const absoluteMetadataPath = path.join(rootDir, metadataPath);
  const errors = [];

  if (!fs.existsSync(absoluteMetadataPath)) {
    return {
      errors: [`Missing legal document metadata: ${metadataPath}`],
    };
  }

  const metadata = JSON.parse(fs.readFileSync(absoluteMetadataPath, 'utf8'));

  for (const { archiveDirectory, metadataKey } of LEGAL_DOCUMENTS) {
    const document = metadata[metadataKey];

    if (!document) {
      errors.push(`Missing legal document metadata entry: ${metadataKey}`);
      continue;
    }

    const expectedArchivePath = path.join(
      'legal',
      'archive',
      archiveDirectory,
      `${document.version}.md`,
    );

    if (document.archivePath !== expectedArchivePath.replaceAll('\\', '/')) {
      errors.push(
        `${metadataKey} archive path must be ${expectedArchivePath.replaceAll('\\', '/')}, got ${document.archivePath}`,
      );
      continue;
    }

    const absoluteArchivePath = path.join(rootDir, document.archivePath);

    if (!fs.existsSync(absoluteArchivePath)) {
      errors.push(
        `Missing current ${metadataKey} archive: ${document.archivePath}`,
      );
      continue;
    }

    const actualHash = sha256Hex(fs.readFileSync(absoluteArchivePath));

    if (actualHash !== document.hash) {
      errors.push(
        `Invalid ${metadataKey} hash for ${document.archivePath}: expected ${document.hash}, got ${actualHash}`,
      );
    }
  }

  return { errors };
}

function run() {
  const { errors } = verifyLegalDocuments();

  if (errors.length === 0) {
    console.log('Legal document archives verified.');
    return;
  }

  console.error('Legal document archive verification failed:');

  for (const error of errors) {
    console.error(`- ${error}`);
  }

  process.exitCode = 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  run();
}
