'use server';

/** @fileoverview Owner-only invitation mutations for the private application. */

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import {
  addAllowedGoogleEmail,
  removeAllowedGoogleEmail,
  updateAllowedGoogleEmail,
} from '@/lib/auth/allowed-google-email-repository';
import { requireAuthenticatedAdminAppUser } from '@/lib/auth/app-shell-runtime';
import { normalizeEmail } from '@/lib/auth/email';
import { getServerEnv } from '@/lib/config/server-env';
import { USER_ROLES } from '@/lib/constants/auth';
import { APP_ROUTES } from '@/lib/constants/routes';
import { enforceServerActionSameOrigin } from '@/lib/rate-limit/actions';
import { enforceRateLimit } from '@/lib/rate-limit/limiter';
import { RATE_LIMIT_POLICY_NAMES } from '@/lib/rate-limit/policies';

const emailSchema = z.email().max(320);
const idSchema = z.string().trim().min(1).max(128);

export type InvitationActionState = {
  status: 'error' | 'success';
  message: string;
};

const forbidden: InvitationActionState = {
  status: 'error',
  message: 'Action réservée au propriétaire.',
};

async function authorizeMutation() {
  const user = await requireAuthenticatedAdminAppUser();
  const ownerEmail = normalizeEmail(getServerEnv().ADMIN_EMAIL);
  if (
    user.role !== USER_ROLES.owner ||
    !ownerEmail ||
    normalizeEmail(user.email) !== ownerEmail
  )
    return null;

  const sameOrigin = await enforceServerActionSameOrigin();
  if (!sameOrigin.ok) return null;

  const rateLimit = await enforceRateLimit({
    action: 'manageAllowedGoogleEmails',
    actor: user.id,
    actorType: 'user',
    policyName: RATE_LIMIT_POLICY_NAMES.sensitiveMutation,
  });
  if (!rateLimit.ok) return null;
  return user;
}

function parseInvitedEmail(formData: FormData) {
  const value = formData.get('email');
  if (typeof value !== 'string') return null;
  const email = normalizeEmail(value);
  if (!email || !emailSchema.safeParse(email).success) return null;
  if (email === normalizeEmail(getServerEnv().ADMIN_EMAIL)) return null;
  return email;
}

/**
 * Adds a Google address after owner, origin, rate and input checks.
 *
 * @param formData Invitation form values.
 * @returns Safe status for the invitation form.
 */
export async function addAllowedGoogleEmailAction(
  formData: FormData,
): Promise<InvitationActionState> {
  const user = await authorizeMutation();
  if (!user) return forbidden;
  const email = parseInvitedEmail(formData);
  if (!email) return { status: 'error', message: 'Adresse email invalide.' };
  try {
    await addAllowedGoogleEmail(email, user.id);
    revalidatePath(APP_ROUTES.adminAllowedEmails);
    return { status: 'success', message: 'Adresse autorisée.' };
  } catch {
    return {
      status: 'error',
      message: 'Cette adresse est déjà autorisée ou indisponible.',
    };
  }
}

/**
 * Corrects an invited address and revokes sessions for the previous address.
 *
 * @param formData Invitation id and replacement address.
 * @returns Safe status for the invitation form.
 */
export async function updateAllowedGoogleEmailAction(
  formData: FormData,
): Promise<InvitationActionState> {
  const user = await authorizeMutation();
  if (!user) return forbidden;
  const id = idSchema.safeParse(formData.get('id'));
  const email = parseInvitedEmail(formData);
  if (!id.success || id.data === 'configured-owner' || !email) {
    return { status: 'error', message: 'Invitation invalide.' };
  }
  try {
    await updateAllowedGoogleEmail(id.data, email, user.id);
    revalidatePath(APP_ROUTES.adminAllowedEmails);
    return {
      status: 'success',
      message: 'Adresse modifiée ; anciennes sessions fermées.',
    };
  } catch {
    return { status: 'error', message: 'Modification impossible.' };
  }
}

/**
 * Removes an invitation and revokes its active sessions.
 *
 * @param formData Invitation id to revoke.
 * @returns Safe status for the invitation form.
 */
export async function removeAllowedGoogleEmailAction(
  formData: FormData,
): Promise<InvitationActionState> {
  const user = await authorizeMutation();
  if (!user) return forbidden;
  const id = idSchema.safeParse(formData.get('id'));
  if (!id.success || id.data === 'configured-owner') {
    return { status: 'error', message: 'Invitation invalide.' };
  }
  try {
    await removeAllowedGoogleEmail(id.data);
    revalidatePath(APP_ROUTES.adminAllowedEmails);
    return { status: 'success', message: 'Accès retiré ; sessions fermées.' };
  } catch {
    return { status: 'error', message: 'Suppression impossible.' };
  }
}
