/**
 * @fileoverview PDF proof generation for admin legal acceptance exports.
 */

import 'server-only';

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';

import type { AdminLegalAcceptanceProofSummary } from './legal-acceptance-repository';

export type LegalAcceptanceProofPdfInput = {
  acceptance: AdminLegalAcceptanceProofSummary;
  adminUserId: string;
  exportedAt: Date;
  target: {
    email: string | null;
    profileId: string;
    userId: string;
  };
};

export type LegalAcceptanceProofPdfResult = {
  bytes: Uint8Array;
  filename: string;
  proofHash: string;
};

type LegalArchiveVerification = {
  actualHash: string | null;
  archivePath: string;
  expectedHash: string;
  label: string;
  status: 'MATCH' | 'MISMATCH' | 'MISSING';
  version: string;
};

type PdfFont = 'regular' | 'bold' | 'mono';

type PdfTextOptions = {
  font?: PdfFont;
  size?: number;
};

type PdfBlock =
  | {
      drawTopDivider: boolean;
      kind: 'document';
      document: LegalArchiveVerification;
    }
  | { kind: 'heading'; text: string }
  | { kind: 'keyValue'; label: string; mono?: boolean; value: string }
  | { kind: 'paragraph'; text: string }
  | { kind: 'title'; subtitle: string; text: string };

const PDF_PAGE_WIDTH = 595;
const PDF_PAGE_HEIGHT = 842;
const PDF_MARGIN_X = 56;
const PDF_TOP_Y = PDF_PAGE_HEIGHT - 54;
const PDF_BOTTOM_Y = 54;
const PDF_KEY_COLUMN_WIDTH = 142;
const PDF_VALUE_X = PDF_MARGIN_X + PDF_KEY_COLUMN_WIDTH;
const LEGAL_ARCHIVE_BASE_PATH = 'legal/archive';
type LegalArchiveDirectory = 'privacy' | 'subscription-terms' | 'terms';

/**
 * Builds a downloadable PDF representation of an existing legal acceptance
 * proof. The database row remains the source of truth; this document is a
 * readable export of that row.
 *
 * @param input Acceptance proof, target account, admin, and export timestamp.
 * @returns PDF bytes, stable filename, and SHA-256 proof hash.
 */
export function createLegalAcceptanceProofPdf(
  input: LegalAcceptanceProofPdfInput,
): LegalAcceptanceProofPdfResult {
  const proofHash = createLegalAcceptanceProofHash(input);
  const blocks = buildLegalAcceptanceProofBlocks(input);
  const bytes = buildSimplePdf(blocks);
  const filename = `patriviz-legal-acceptance-proof-${sanitizeFilenamePart(input.target.userId)}-${input.acceptance.id}-${input.exportedAt.toISOString().slice(0, 10)}.pdf`;

  return {
    bytes,
    filename,
    proofHash,
  };
}

/**
 * Computes a stable SHA-256 digest for the exported legal acceptance proof
 * payload before it is rendered as PDF.
 *
 * @param input Acceptance proof, target account, admin, and export timestamp.
 * @returns Hex-encoded SHA-256 digest.
 */
export function createLegalAcceptanceProofHash(
  input: LegalAcceptanceProofPdfInput,
) {
  return createHash('sha256')
    .update(JSON.stringify(toProofHashPayload(input)))
    .digest('hex');
}

function toProofHashPayload(input: LegalAcceptanceProofPdfInput) {
  return {
    acceptance: {
      acceptedAt: input.acceptance.acceptedAt.toISOString(),
      createdAt: input.acceptance.createdAt.toISOString(),
      deletedAccountAt:
        input.acceptance.deletedAccountAt?.toISOString() ?? null,
      id: input.acceptance.id,
      ipHash: input.acceptance.ipHash,
      privacyHash: input.acceptance.privacyHash,
      privacyVersion: input.acceptance.privacyVersion,
      retentionUntil: input.acceptance.retentionUntil?.toISOString() ?? null,
      source: input.acceptance.source,
      subscriptionTermsHash: input.acceptance.subscriptionTermsHash,
      subscriptionTermsVersion: input.acceptance.subscriptionTermsVersion,
      termsHash: input.acceptance.termsHash,
      termsVersion: input.acceptance.termsVersion,
      userAgent: input.acceptance.userAgent,
    },
    adminUserId: input.adminUserId,
    archiveVerification: getLegalArchiveVerifications(input.acceptance),
    exportedAt: input.exportedAt.toISOString(),
    target: input.target,
  };
}

function buildLegalAcceptanceProofBlocks(input: LegalAcceptanceProofPdfInput) {
  const documents = getLegalArchiveVerifications(input.acceptance);

  return [
    {
      kind: 'title',
      subtitle: "Preuve d'acceptation légale",
      text: 'Patriviz',
    },
    {
      kind: 'paragraph',
      text: "Ce document exporte une preuve d'acceptation déjà enregistrée dans le registre Patriviz. Il ne crée pas une nouvelle acceptation.",
    },
    { kind: 'heading', text: 'Synthèse' },
    {
      kind: 'keyValue',
      label: 'Utilisateur',
      value: input.target.email ?? 'e-mail non renseigné',
    },
    { kind: 'keyValue', label: 'ID utilisateur', value: input.target.userId },
    { kind: 'keyValue', label: 'ID profil', value: input.target.profileId },
    {
      kind: 'keyValue',
      label: 'Acceptée le',
      value: formatIsoDate(input.acceptance.acceptedAt),
    },
    {
      kind: 'keyValue',
      label: 'Source',
      value: formatLegalAcceptanceSource(input.acceptance.source),
    },
    { kind: 'heading', text: 'Documents vérifiés' },
    ...documents.map(
      (document, index): PdfBlock => ({
        drawTopDivider: index > 0,
        kind: 'document',
        document,
      }),
    ),
    { kind: 'heading', text: 'Preuve technique' },
    { kind: 'keyValue', label: 'ID acceptation', value: input.acceptance.id },
    {
      kind: 'keyValue',
      label: 'Créée le',
      value: formatIsoDate(input.acceptance.createdAt),
    },
    {
      kind: 'keyValue',
      label: 'IP hashée',
      mono: Boolean(input.acceptance.ipHash),
      value: input.acceptance.ipHash ?? 'non disponible',
    },
    {
      kind: 'keyValue',
      label: 'User-agent',
      value: input.acceptance.userAgent ?? 'non disponible',
    },
    { kind: 'heading', text: 'Vérification' },
    {
      kind: 'paragraph',
      text: "Les hashes d'archive sont recalculés pendant l'export à partir des fichiers Markdown archivés. Un résultat conforme signifie que le document archivé correspond au hash enregistré lors de l'acceptation.",
    },
    { kind: 'heading', text: 'Conservation et export' },
    ...getDeletedAccountPdfBlocks(input.acceptance.deletedAccountAt),
    {
      kind: 'keyValue',
      label: 'Exporté le',
      value: formatIsoDate(input.exportedAt),
    },
    { kind: 'keyValue', label: 'Admin', value: input.adminUserId },
  ] satisfies PdfBlock[];
}

function getDeletedAccountPdfBlocks(deletedAccountAt: Date | null): PdfBlock[] {
  if (!deletedAccountAt) {
    return [];
  }

  return [
    {
      kind: 'keyValue',
      label: 'Compte supprimé le',
      value: formatIsoDate(deletedAccountAt),
    },
  ];
}

function getLegalArchiveVerifications(
  acceptance: AdminLegalAcceptanceProofSummary,
): LegalArchiveVerification[] {
  return getLegalArchiveVerificationInputs(acceptance).map((document) => {
    const actualHash = readLegalArchiveHash(
      document.archiveDirectory,
      document.version,
    );

    return {
      actualHash,
      archivePath: getLegalArchivePath(
        document.archiveDirectory,
        document.version,
      ),
      expectedHash: document.expectedHash,
      label: document.label,
      status: getLegalArchiveVerificationStatus({
        actualHash,
        expectedHash: document.expectedHash,
      }),
      version: document.version,
    };
  });
}

function getLegalArchiveVerificationInputs(
  acceptance: AdminLegalAcceptanceProofSummary,
) {
  const documents = [
    {
      archiveDirectory: 'terms' as const,
      expectedHash: acceptance.termsHash,
      label: "Conditions générales d'utilisation",
      version: acceptance.termsVersion,
    },
    acceptance.subscriptionTermsHash && acceptance.subscriptionTermsVersion
      ? {
          archiveDirectory: 'subscription-terms' as const,
          expectedHash: acceptance.subscriptionTermsHash,
          label: "Conditions d'abonnement",
          version: acceptance.subscriptionTermsVersion,
        }
      : null,
    {
      archiveDirectory: 'privacy' as const,
      expectedHash: acceptance.privacyHash,
      label: 'Politique de confidentialité',
      version: acceptance.privacyVersion,
    },
  ].filter((document): document is NonNullable<typeof document> =>
    Boolean(document),
  );

  return documents;
}

function readLegalArchiveHash(
  archiveDirectory: LegalArchiveDirectory,
  version: string,
) {
  if (!isSafeLegalArchiveVersion(version)) {
    return null;
  }

  try {
    return createHash('sha256')
      .update(readLegalArchiveFile(archiveDirectory, version))
      .digest('hex');
  } catch {
    return null;
  }
}

function readLegalArchiveFile(
  archiveDirectory: LegalArchiveDirectory,
  version: string,
) {
  const filename = `${version}.md`;

  switch (archiveDirectory) {
    case 'privacy':
      return readFileSync(
        path.join(process.cwd(), 'legal/archive/privacy', filename),
      );
    case 'subscription-terms':
      return readFileSync(
        path.join(process.cwd(), 'legal/archive/subscription-terms', filename),
      );
    case 'terms':
      return readFileSync(
        path.join(process.cwd(), 'legal/archive/terms', filename),
      );
  }
}

function isSafeLegalArchiveVersion(version: string) {
  return (
    version.length > 0 &&
    version !== '.' &&
    version !== '..' &&
    path.basename(version) === version
  );
}

function getLegalArchiveVerificationStatus(input: {
  actualHash: string | null;
  expectedHash: string;
}): LegalArchiveVerification['status'] {
  if (!input.actualHash) {
    return 'MISSING';
  }

  return input.actualHash === input.expectedHash ? 'MATCH' : 'MISMATCH';
}

function formatLegalArchiveVerificationStatus(
  status: LegalArchiveVerification['status'],
) {
  if (status === 'MATCH') {
    return 'conforme';
  }

  if (status === 'MISSING') {
    return 'archive introuvable';
  }

  return 'écart détecté';
}

function buildSimplePdf(blocks: PdfBlock[]) {
  const pages = renderPdfPages(blocks);
  const objects: string[] = [];
  const pageObjectIds: number[] = [];

  objects.push('<< /Type /Catalog /Pages 2 0 R >>');
  objects.push('<< /Type /Pages /Kids [] /Count 0 >>');
  objects.push(
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
  );
  objects.push(
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
  );
  objects.push(
    '<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>',
  );

  for (const pageContent of pages) {
    const contentObjectId = objects.length + 1;
    const pageObjectId = objects.length + 2;

    objects.push(
      `<< /Length ${pageContent.length} >>\nstream\n${pageContent}\nendstream`,
    );
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PDF_PAGE_WIDTH} ${PDF_PAGE_HEIGHT}] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >> >> /Contents ${contentObjectId} 0 R >>`,
    );
    pageObjectIds.push(pageObjectId);
  }

  objects[1] = `<< /Type /Pages /Kids [${pageObjectIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageObjectIds.length} >>`;

  return encodePdfObjects(objects);
}

function renderPdfPages(blocks: PdfBlock[]) {
  const pages: string[] = [];
  let operations: string[] = [];
  let y = PDF_TOP_Y;

  const ensureSpace = (height: number) => {
    if (y - height >= PDF_BOTTOM_Y) {
      return;
    }

    pages.push(operations.join('\n'));
    operations = [];
    y = PDF_TOP_Y;
  };

  const pushText = (
    x: number,
    textY: number,
    text: string,
    options: PdfTextOptions = {},
  ) => {
    const size = options.size ?? 10;
    const font = getPdfFontResource(options.font ?? 'regular');
    operations.push(
      `BT /${font} ${size} Tf ${x} ${textY} Td (${escapePdfText(text)}) Tj ET`,
    );
  };

  const pushDivider = (dividerY: number) => {
    operations.push(
      `0.5 w ${PDF_MARGIN_X} ${dividerY} m ${PDF_PAGE_WIDTH - PDF_MARGIN_X} ${dividerY} l S`,
    );
  };

  const renderParagraph = (text: string) => {
    const lines = wrapPdfText(text, 98);
    const height = lines.length * 13 + 12;

    ensureSpace(height);
    for (const line of lines) {
      pushText(PDF_MARGIN_X, y, line, { size: 10 });
      y -= 13;
    }
    y -= 10;
  };

  const renderKeyValue = (label: string, value: string, mono = false) => {
    const valueMaxLength = mono ? 55 : 68;
    const valueLines = wrapPdfText(value, valueMaxLength);
    const height = Math.max(1, valueLines.length) * 13 + 8;

    ensureSpace(height);
    pushText(PDF_MARGIN_X, y, label.toUpperCase(), { font: 'bold', size: 8 });

    for (const [index, line] of valueLines.entries()) {
      pushText(PDF_VALUE_X, y - index * 13, line, {
        font: mono ? 'mono' : 'regular',
        size: mono ? 8.5 : 10,
      });
    }

    y -= height;
  };

  const renderDocument = (
    document: LegalArchiveVerification,
    drawTopDivider: boolean,
  ) => {
    const status = formatLegalArchiveVerificationStatus(document.status);
    const headerLines = wrapPdfText(document.label, 58);
    const expectedLines = wrapPdfText(document.expectedHash, 55);
    const actualLines = wrapPdfText(
      document.actualHash ?? 'archive introuvable',
      55,
    );
    const blockHeight =
      headerLines.length * 13 +
      113 +
      (expectedLines.length + actualLines.length) * 12;

    ensureSpace(blockHeight);
    if (drawTopDivider) {
      pushDivider(y + 16);
    }
    for (const [index, line] of headerLines.entries()) {
      pushText(PDF_MARGIN_X, y - index * 13, line, {
        font: 'bold',
        size: 11,
      });
    }
    y -= headerLines.length * 13 + 8;

    renderKeyValue('Statut', status.toUpperCase());
    renderKeyValue('Version', document.version);
    renderKeyValue('Archive', document.archivePath);
    renderKeyValue('Hash enregistré', document.expectedHash, true);
    renderKeyValue(
      'Hash recalculé',
      document.actualHash ?? 'archive introuvable',
      Boolean(document.actualHash),
    );
    y -= 4;
  };

  for (const block of blocks) {
    if (block.kind === 'title') {
      ensureSpace(54);
      pushText(PDF_MARGIN_X, y, block.text, { font: 'bold', size: 18 });
      y -= 20;
      pushText(PDF_MARGIN_X, y, block.subtitle, { size: 12 });
      y -= 24;
      continue;
    }

    if (block.kind === 'heading') {
      ensureSpace(32);
      y -= 4;
      pushText(PDF_MARGIN_X, y, block.text, { font: 'bold', size: 13 });
      y -= 8;
      pushDivider(y);
      y -= 18;
      continue;
    }

    if (block.kind === 'paragraph') {
      renderParagraph(block.text);
      continue;
    }

    if (block.kind === 'keyValue') {
      renderKeyValue(block.label, block.value, block.mono);
      continue;
    }

    renderDocument(block.document, block.drawTopDivider);
  }

  pages.push(operations.join('\n'));

  return pages.length > 0 ? pages : [''];
}

function encodePdfObjects(objects: string[]) {
  const header = '%PDF-1.4\n';
  const chunks = [header];
  const offsets: number[] = [];
  let offset = header.length;

  objects.forEach((object, index) => {
    offsets.push(offset);
    const chunk = `${index + 1} 0 obj\n${object}\nendobj\n`;
    chunks.push(chunk);
    offset += chunk.length;
  });

  const xrefOffset = offset;
  const xrefRows = offsets
    .map(
      (objectOffset) =>
        `${objectOffset.toString().padStart(10, '0')} 00000 n \n`,
    )
    .join('');
  const trailer = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${xrefRows}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  chunks.push(trailer);

  return new TextEncoder().encode(chunks.join(''));
}

function escapePdfText(value: string) {
  return Array.from(getWinAnsiBytes(value))
    .map((byte) => {
      if (byte === 0x28 || byte === 0x29 || byte === 0x5c) {
        return `\\${String.fromCharCode(byte)}`;
      }

      if (byte < 0x20 || byte > 0x7e) {
        return `\\${byte.toString(8).padStart(3, '0')}`;
      }

      return String.fromCharCode(byte);
    })
    .join('');
}

function normalizePdfText(value: string) {
  return value.replace(/[^\u0020-\u007e\u00a0-\u00ff]/g, "'");
}

function wrapPdfText(value: string, maxLength: number) {
  const normalized = normalizePdfText(value).replace(/\s+/g, ' ').trim();

  if (!normalized) {
    return [''];
  }

  const lines: string[] = [];
  let currentLine = '';

  for (const word of normalized.split(' ')) {
    const splitWords = splitPdfToken(word, maxLength);

    for (const token of splitWords) {
      const candidate = currentLine ? `${currentLine} ${token}` : token;

      if (candidate.length <= maxLength) {
        currentLine = candidate;
        continue;
      }

      if (currentLine) {
        lines.push(currentLine);
      }
      currentLine = token;
    }
  }

  if (currentLine) {
    lines.push(currentLine);
  }

  return lines;
}

function splitPdfToken(token: string, maxLength: number) {
  if (token.length <= maxLength) {
    return [token];
  }

  const chunks: string[] = [];
  for (let index = 0; index < token.length; index += maxLength) {
    chunks.push(token.slice(index, index + maxLength));
  }

  return chunks;
}

function getPdfFontResource(font: PdfFont) {
  if (font === 'bold') {
    return 'F2';
  }

  if (font === 'mono') {
    return 'F3';
  }

  return 'F1';
}

function formatLegalAcceptanceSource(
  source: AdminLegalAcceptanceProofSummary['source'],
) {
  if (source === 'APP_GATE') {
    return 'Accès application';
  }

  if (source === 'CHECKOUT') {
    return 'Checkout';
  }

  return source;
}

function formatIsoDate(value: Date) {
  return value.toISOString();
}

function getLegalArchivePath(
  archiveDirectory: LegalArchiveDirectory,
  version: string,
) {
  return `${LEGAL_ARCHIVE_BASE_PATH}/${archiveDirectory}/${version}.md`;
}

function sanitizeFilenamePart(value: string) {
  return value.trim().replace(/[^a-zA-Z0-9_-]/g, '-');
}

function getWinAnsiBytes(value: string) {
  return normalizePdfText(value).split('').map(getWinAnsiByte);
}

function getWinAnsiByte(character: string) {
  const codePoint = character.codePointAt(0) ?? 0x27;

  if (codePoint <= 0xff) {
    return codePoint;
  }

  return 0x27;
}
