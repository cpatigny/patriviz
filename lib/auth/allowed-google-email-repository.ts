/**
 * @fileoverview Persisted invitation lookup for private Google sign-in.
 */

import 'server-only';

import { prisma } from '@/lib/prisma';
import { normalizeEmail } from './email';

export type AllowedGoogleEmailEntry = {
  id: string;
  email: string;
  isOwner: boolean;
  createdAt: Date | null;
};

/**
 * Checks whether a normalized Google address has an active invitation.
 *
 * @param normalizedEmail Lowercased, trimmed Google address.
 * @returns True when an invitation exists.
 */
export async function hasAllowedGoogleEmail(normalizedEmail: string) {
  const record = await prisma.allowedGoogleEmail.findUnique({
    select: { id: true },
    where: { email: normalizedEmail },
  });
  return Boolean(record);
}

/**
 * Lists invitations together with the protected owner entry.
 *
 * @param ownerEmail Configured owner address.
 * @returns The owner and persisted invitations ordered by email.
 */
export async function listAllowedGoogleEmails(
  ownerEmail: string,
): Promise<AllowedGoogleEmailEntry[]> {
  const owner = normalizeEmail(ownerEmail);
  if (!owner) throw new Error('Owner email is not configured.');
  const invitations = await prisma.allowedGoogleEmail.findMany({
    orderBy: { email: 'asc' },
    select: { id: true, email: true, createdAt: true },
  });
  return [
    { id: 'configured-owner', email: owner, isOwner: true, createdAt: null },
    ...invitations
      .filter((entry) => entry.email !== owner)
      .map((entry) => ({ ...entry, isOwner: false })),
  ];
}

/**
 * Invites a Google address; the database unique constraint prevents duplicates.
 *
 * @param email Address to invite.
 * @param actorUserId Owner creating the invitation.
 * @returns Persisted invitation.
 */
export async function addAllowedGoogleEmail(
  email: string,
  actorUserId: string,
) {
  const normalizedEmail = normalizeEmail(email);
  if (!normalizedEmail) throw new Error('Email is required.');
  return prisma.allowedGoogleEmail.create({
    data: {
      email: normalizedEmail,
      createdByUserId: actorUserId,
      updatedByUserId: actorUserId,
    },
  });
}

/**
 * Changes an invitation and revokes sessions linked to its former address.
 *
 * @param id Invitation identifier.
 * @param email New Google address.
 * @param actorUserId Owner changing the invitation.
 * @returns Updated invitation.
 */
export async function updateAllowedGoogleEmail(
  id: string,
  email: string,
  actorUserId: string,
) {
  const normalizedEmail = normalizeEmail(email);
  if (!normalizedEmail) throw new Error('Email is required.');
  return prisma.$transaction(async (transaction) => {
    const previous = await transaction.allowedGoogleEmail.findUniqueOrThrow({
      where: { id },
    });
    const next = await transaction.allowedGoogleEmail.update({
      where: { id },
      data: { email: normalizedEmail, updatedByUserId: actorUserId },
    });
    if (previous.email !== normalizedEmail) {
      await transaction.session.deleteMany({
        where: { user: { email: previous.email } },
      });
    }
    return next;
  });
}

/**
 * Removes an invitation and all sessions belonging to its Google address.
 *
 * @param id Invitation identifier.
 * @returns Deleted invitation.
 */
export async function removeAllowedGoogleEmail(id: string) {
  return prisma.$transaction(async (transaction) => {
    const previous = await transaction.allowedGoogleEmail.delete({
      where: { id },
    });
    await transaction.session.deleteMany({
      where: { user: { email: previous.email } },
    });
    return previous;
  });
}
