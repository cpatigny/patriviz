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
      where: { email: string };
      select: { id: true };
    }): Promise<{ id: string } | null>;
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
  };
};

export const CREATE_ALLOWLIST_ENTRY_ERRORS = {
  duplicate: 'duplicate',
  invalidEmail: 'invalid_email',
} as const;

type CreateAllowlistEntryErrorCode =
  (typeof CREATE_ALLOWLIST_ENTRY_ERRORS)[keyof typeof CREATE_ALLOWLIST_ENTRY_ERRORS];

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
