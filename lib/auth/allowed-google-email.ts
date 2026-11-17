/**
 * @fileoverview Pure access policy for invited Google accounts and the owner.
 */

import { normalizeEmail } from './email';

/**
 * Checks a Google email against the protected owner and persisted invitations.
 *
 * @param email Address returned by Google.
 * @param ownerEmail Bootstrap owner configured for this installation.
 * @param hasInvitation Lookup for normalized invited addresses.
 * @returns Whether the address may access Patriviz.
 */
export async function resolveAllowedGoogleEmail(
  email: string | null | undefined,
  ownerEmail: string | null | undefined,
  hasInvitation: (normalizedEmail: string) => Promise<boolean>,
): Promise<boolean> {
  const normalizedEmail = normalizeEmail(email);
  if (!normalizedEmail) return false;

  const normalizedOwner = normalizeEmail(ownerEmail);
  if (normalizedOwner && normalizedEmail === normalizedOwner) return true;

  return hasInvitation(normalizedEmail);
}
