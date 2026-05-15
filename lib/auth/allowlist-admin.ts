/**
 * @fileoverview Admin allowlist policies, validation helpers, and DB-agnostic
 * services.
 */

import { normalizeEmail } from '@/lib/auth/email';
import type {
  AllowlistEntry,
  AllowlistEntryIdentifier,
} from '@/lib/types/auth';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Minimal write contract for admin allowlist mutations.
 */
export type {
  AllowlistEntry,
  AllowlistEntryIdentifier,
} from '@/lib/types/auth';

type AllowlistRepository = {
  createAllowlistEntry(input: {
    email: string;
    note: string | null;
  }): Promise<AllowlistEntry>;
  deleteAllowlistEntryById(id: string): Promise<AllowlistEntryIdentifier>;
  findAllowlistEntryByEmail(email: string): Promise<{ id: string } | null>;
  findAllowlistEntryById(id: string): Promise<AllowlistEntryIdentifier | null>;
};

export const CREATE_ALLOWLIST_ENTRY_ERRORS = {
  duplicate: 'duplicate',
  invalidEmail: 'invalid_email',
} as const;

export const REMOVE_ALLOWLIST_ENTRY_ERRORS = {
  notFound: 'not_found',
  selfRemoval: 'self_removal',
} as const;

type CreateAllowlistEntryErrorCode =
  (typeof CREATE_ALLOWLIST_ENTRY_ERRORS)[keyof typeof CREATE_ALLOWLIST_ENTRY_ERRORS];

type RemoveAllowlistEntryErrorCode =
  (typeof REMOVE_ALLOWLIST_ENTRY_ERRORS)[keyof typeof REMOVE_ALLOWLIST_ENTRY_ERRORS];

export type CreateAllowlistEntryResult =
  | {
      ok: true;
      entry: {
        id: string;
        email: string;
        note: string | null;
        createdAt: Date;
        updatedAt: Date;
      };
    }
  | {
      ok: false;
      code: CreateAllowlistEntryErrorCode;
    };

export type RemoveAllowlistEntryResult =
  | {
      ok: true;
      entry: {
        id: string;
        email: string;
      };
    }
  | {
      ok: false;
      code: RemoveAllowlistEntryErrorCode;
    };

/**
 * Normalizes an admin-provided allowlist email before validation and storage.
 *
 * @param email Raw email received from admin input.
 * @returns A lowercased normalized email or an empty string when invalid.
 */
export function normalizeAllowlistEmail(email?: string | null) {
  return normalizeEmail(email) ?? '';
}

/**
 * Normalizes the optional note attached to an allowlist entry.
 *
 * @param note Optional admin note attached to the allowlist entry.
 * @returns A trimmed note or `null` when the note is empty.
 */
export function normalizeAllowlistNote(note?: string | null) {
  const trimmedNote = note?.trim() ?? '';

  return trimmedNote ? trimmedNote : null;
}

/**
 * Returns whether the provided email is valid enough for the allowlist form.
 *
 * @param email Normalized allowlist email candidate.
 * @returns `true` when the candidate matches the expected email shape.
 */
export function isValidAllowlistEmail(email: string) {
  return EMAIL_PATTERN.test(email);
}

/**
 * Creates a new allowlist entry after normalizing and validating the form
 * input. Duplicate emails are reported explicitly so the UI can give a clear
 * admin-facing message.
 *
 * @param repository Persistence contract used by the pure allowlist service.
 * @param input Raw admin-provided allowlist payload.
 * @returns A success result with the created entry or a stable domain error.
 */
export async function createAllowlistEntry(
  repository: AllowlistRepository,
  input: {
    email?: string | null;
    note?: string | null;
  },
): Promise<CreateAllowlistEntryResult> {
  const email = normalizeAllowlistEmail(input.email);
  const note = normalizeAllowlistNote(input.note);

  if (!email || !isValidAllowlistEmail(email)) {
    return {
      ok: false,
      code: CREATE_ALLOWLIST_ENTRY_ERRORS.invalidEmail,
    };
  }

  const existingEntry = await repository.findAllowlistEntryByEmail(email);

  if (existingEntry) {
    return {
      ok: false,
      code: CREATE_ALLOWLIST_ENTRY_ERRORS.duplicate,
    };
  }

  const entry = await repository.createAllowlistEntry({ email, note });

  return {
    ok: true,
    entry,
  };
}

/**
 * Removes an existing allowlist entry by id. Missing rows are reported
 * explicitly so the admin UI can surface a clear message if the list changed
 * concurrently.
 *
 * @param repository Persistence contract used by the pure allowlist service.
 * @param input Raw allowlist identifier payload.
 * @returns A success result with the removed entry or a stable domain error.
 */
export async function removeAllowlistEntry(
  repository: AllowlistRepository,
  input: { id?: string | null; currentAdminEmail?: string | null },
): Promise<RemoveAllowlistEntryResult> {
  const id = input.id?.trim() ?? '';
  const currentAdminEmail = normalizeEmail(input.currentAdminEmail);

  if (!id) {
    return {
      ok: false,
      code: REMOVE_ALLOWLIST_ENTRY_ERRORS.notFound,
    };
  }

  const existingEntry = await repository.findAllowlistEntryById(id);

  if (!existingEntry) {
    return {
      ok: false,
      code: REMOVE_ALLOWLIST_ENTRY_ERRORS.notFound,
    };
  }

  if (currentAdminEmail && existingEntry.email === currentAdminEmail) {
    return {
      ok: false,
      code: REMOVE_ALLOWLIST_ENTRY_ERRORS.selfRemoval,
    };
  }

  const entry = await repository.deleteAllowlistEntryById(id);

  return {
    ok: true,
    entry,
  };
}
