/**
 * @fileoverview Admin allowlist policies, validation helpers, and DB-agnostic
 * services.
 */

import { normalizeEmail } from '@/lib/auth/email';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Minimal write contract for admin allowlist mutations.
 */
type AllowlistWriter = {
  allowedUser: {
    findUnique(args: {
      where: { email: string } | { id: string };
      select: { id: true } | { id: true; email: true };
    }): Promise<{ id: string } | { id: string; email: string } | null>;
    create(args: {
      data: { email: string; note: string | null };
      select: {
        id: true;
        email: true;
        note: true;
        createdAt: true;
        updatedAt: true;
      };
    }): Promise<{
      id: string;
      email: string;
      note: string | null;
      createdAt: Date;
      updatedAt: Date;
    }>;
    delete(args: {
      where: { id: string };
      select: { id: true; email: true };
    }): Promise<{
      id: string;
      email: string;
    }>;
  };
};

export const CREATE_ALLOWLIST_ENTRY_ERRORS = {
  duplicate: 'duplicate',
  invalidEmail: 'invalid_email',
} as const;

export const REMOVE_ALLOWLIST_ENTRY_ERRORS = {
  notFound: 'not_found',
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
 */
export function normalizeAllowlistEmail(email?: string | null) {
  return normalizeEmail(email) ?? '';
}

/**
 * Normalizes the optional note attached to an allowlist entry.
 */
export function normalizeAllowlistNote(note?: string | null) {
  const trimmedNote = note?.trim() ?? '';

  return trimmedNote ? trimmedNote : null;
}

/**
 * Returns whether the provided email is valid enough for the allowlist form.
 */
export function isValidAllowlistEmail(email: string) {
  return EMAIL_PATTERN.test(email);
}

/**
 * Creates a new allowlist entry after normalizing and validating the form
 * input. Duplicate emails are reported explicitly so the UI can give a clear
 * admin-facing message.
 */
export async function createAllowlistEntry(
  db: AllowlistWriter,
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

  const existingEntry = await db.allowedUser.findUnique({
    where: { email },
    select: { id: true },
  });

  if (existingEntry) {
    return {
      ok: false,
      code: CREATE_ALLOWLIST_ENTRY_ERRORS.duplicate,
    };
  }

  const entry = await db.allowedUser.create({
    data: {
      email,
      note,
    },
    select: {
      id: true,
      email: true,
      note: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  return {
    ok: true,
    entry,
  };
}

/**
 * Removes an existing allowlist entry by id. Missing rows are reported
 * explicitly so the admin UI can surface a clear message if the list changed
 * concurrently.
 */
export async function removeAllowlistEntry(
  db: AllowlistWriter,
  input: { id?: string | null },
): Promise<RemoveAllowlistEntryResult> {
  const id = input.id?.trim() ?? '';

  if (!id) {
    return {
      ok: false,
      code: REMOVE_ALLOWLIST_ENTRY_ERRORS.notFound,
    };
  }

  const existingEntry = await db.allowedUser.findUnique({
    where: { id },
    select: { id: true, email: true },
  });

  if (!existingEntry || !('email' in existingEntry)) {
    return {
      ok: false,
      code: REMOVE_ALLOWLIST_ENTRY_ERRORS.notFound,
    };
  }

  const entry = await db.allowedUser.delete({
    where: { id },
    select: { id: true, email: true },
  });

  return {
    ok: true,
    entry,
  };
}
