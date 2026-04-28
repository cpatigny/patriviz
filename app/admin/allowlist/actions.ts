'use server';

import { refresh } from 'next/cache';

import { auth } from '@/auth';
import { CREATE_ALLOWLIST_ENTRY_ERRORS } from '@/lib/auth/allowlist-admin';
import { requireAdminAccess } from '@/lib/auth/admin-runtime';
import {
  createPrismaAllowlistEntry,
  removePrismaAllowlistEntry,
} from '@/lib/auth/allowlist-admin-repository';
import {
  ADD_ALLOWLIST_ENTRY_FORM_ERRORS,
  MAX_ALLOWLIST_NOTE_LENGTH,
  parseAddAllowlistEntryFormData,
  parseRemoveAllowlistEntryFormData,
} from '@/lib/validation/allowlist';

export type AddAllowlistEntryState = {
  emailError: string | null;
  focusField: 'email' | null;
  message: string | null;
  status: 'error' | 'idle' | 'success';
};

export type RemoveAllowlistEntryState = {
  message: string | null;
  status: 'error' | 'idle' | 'success';
};

/**
 * Server action used by the admin allowlist form to create a new authorized
 * email entry.
 */
export async function addAllowlistEntryAction(
  _previousState: AddAllowlistEntryState,
  formData: FormData,
): Promise<AddAllowlistEntryState> {
  const session = await auth();
  await requireAdminAccess(session?.user?.email);

  const parsedFormData = parseAddAllowlistEntryFormData(formData);

  if (!parsedFormData.ok) {
    if (parsedFormData.code === ADD_ALLOWLIST_ENTRY_FORM_ERRORS.noteTooLong) {
      return {
        emailError: null,
        focusField: null,
        message: `La note dépasse ${MAX_ALLOWLIST_NOTE_LENGTH} caractères`,
        status: 'error',
      };
    }

    return {
      emailError: 'L’adresse e-mail est invalide',
      focusField: 'email',
      message: 'L’adresse e-mail est invalide',
      status: 'error',
    };
  }

  const result = await createPrismaAllowlistEntry({
    email: parsedFormData.data.email,
    ...(parsedFormData.data.note !== undefined
      ? { note: parsedFormData.data.note }
      : {}),
  });

  if (!result.ok) {
    if (result.code === CREATE_ALLOWLIST_ENTRY_ERRORS.invalidEmail) {
      return {
        emailError: 'L’adresse e-mail est invalide',
        focusField: 'email',
        message: 'L’adresse e-mail est invalide',
        status: 'error',
      };
    }

    return {
      emailError: 'Cette adresse est déjà présente dans la liste',
      focusField: 'email',
      message: 'Cette adresse existe déjà dans les accès autorisés',
      status: 'error',
    };
  }

  refresh();

  return {
    emailError: null,
    focusField: null,
    message: `Adresse ajoutée : ${result.entry.email}.`,
    status: 'success',
  };
}

/**
 * Server action used by the admin allowlist table to remove an authorized
 * email entry.
 */
export async function removeAllowlistEntryAction(
  _previousState: RemoveAllowlistEntryState,
  formData: FormData,
): Promise<RemoveAllowlistEntryState> {
  const session = await auth();
  await requireAdminAccess(session?.user?.email);

  const parsedFormData = parseRemoveAllowlistEntryFormData(formData);

  if (!parsedFormData.ok) {
    return {
      message: 'Cette adresse n’est plus présente dans les accès autorisés',
      status: 'error',
    };
  }

  const result = await removePrismaAllowlistEntry({
    id: parsedFormData.data.entryId,
  });

  if (!result.ok) {
    return {
      message: 'Cette adresse n’est plus présente dans les accès autorisés',
      status: 'error',
    };
  }

  return {
    message: `Adresse retirée : ${result.entry.email}.`,
    status: 'success',
  };
}
