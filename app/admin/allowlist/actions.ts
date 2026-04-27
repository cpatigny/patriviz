'use server';

import { refresh } from 'next/cache';

import { auth } from '@/auth';
import { CREATE_ALLOWLIST_ENTRY_ERRORS } from '@/lib/auth/allowlist-admin';
import { requireAdminAccess } from '@/lib/auth/admin-runtime';
import {
  createPrismaAllowlistEntry,
  removePrismaAllowlistEntry,
} from '@/lib/auth/allowlist-admin-repository';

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
  const email = formData.get('email')?.toString();
  const note = formData.get('note')?.toString();

  const result = await createPrismaAllowlistEntry({
    ...(email !== undefined ? { email } : {}),
    ...(note !== undefined ? { note } : {}),
  });

  if (!result.ok) {
    if (result.code === CREATE_ALLOWLIST_ENTRY_ERRORS.invalidEmail) {
      return {
        emailError: 'Renseignez une adresse e-mail valide.',
        focusField: 'email',
        message: 'Ajout impossible tant que l’adresse e-mail n’est pas valide.',
        status: 'error',
      };
    }

    return {
      emailError: 'Cette adresse est déjà présente dans la liste.',
      focusField: 'email',
      message: 'L’adresse existe déjà dans les accès autorisés.',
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
  const id = formData.get('entryId')?.toString();

  const result = await removePrismaAllowlistEntry({
    ...(id !== undefined ? { id } : {}),
  });

  if (!result.ok) {
    return {
      message: 'Cette adresse n’est plus présente dans les accès autorisés.',
      status: 'error',
    };
  }

  return {
    message: `Adresse retirée : ${result.entry.email}.`,
    status: 'success',
  };
}
