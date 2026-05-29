/**
 * @fileoverview Versioned legal document metadata used when recording
 * checkout-time acceptance evidence.
 */

import 'server-only';

import { createHash } from 'node:crypto';

export const LEGAL_ACCEPTANCE_RETENTION_YEARS = 5;

const CURRENT_TERMS_CANONICAL_TEXT = [
  'Patriviz est un outil de suivi et de visualisation patrimoniale.',
  'Les informations, calculs et estimations affiches sont fournis a titre indicatif et ne constituent pas un conseil financier, fiscal, juridique ou patrimonial personnalise.',
  'Vous restez responsable de vos decisions et pouvez consulter un professionnel qualifie avant toute decision engageante.',
].join('\n');

const CURRENT_PRIVACY_CANONICAL_TEXT =
  'Politique de confidentialite Patriviz couvrant les donnees de compte, donnees de portefeuille, journaux operationnels, sous-traitants, durees de conservation et droits des personnes.';

export const CURRENT_LEGAL_DOCUMENTS = {
  privacyHash: createLegalDocumentHash(CURRENT_PRIVACY_CANONICAL_TEXT),
  privacyVersion: '2026-05-29',
  termsHash: createLegalDocumentHash(CURRENT_TERMS_CANONICAL_TEXT),
  termsVersion: '2026-05-29',
} as const;

/**
 * Builds the stable hash stored with each legal acceptance row.
 *
 * @param content Canonical text representing the accepted legal document.
 * @returns SHA-256 hex digest.
 */
export function createLegalDocumentHash(content: string) {
  return createHash('sha256').update(content).digest('hex');
}
