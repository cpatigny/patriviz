/**
 * @fileoverview Validation helpers for admin billing mutations.
 */

import { z } from 'zod';

import { BILLING_PLANS } from '@/lib/billing/billing-plans';
import { ADMIN_USER_MANAGEMENT_CONFIRMATION_TEXT } from '@/lib/constants/auth';

const grantFreeSubscriptionSchema = z
  .object({
    confirmation: z.literal(ADMIN_USER_MANAGEMENT_CONFIRMATION_TEXT),
    plan: z.enum([BILLING_PLANS.essential, BILLING_PLANS.pro]),
    userId: z.string().trim().min(1),
  })
  .strict();

const grantTemporaryTrialSchema = z
  .object({
    confirmation: z.literal(ADMIN_USER_MANAGEMENT_CONFIRMATION_TEXT),
    internalNote: z.string().trim().min(12).max(1_000),
    plan: z.enum([BILLING_PLANS.essential, BILLING_PLANS.pro]),
    trialDays: z.coerce.number().int().min(1).max(180),
    userId: z.string().trim().min(1),
  })
  .strict();

export type GrantFreeSubscriptionFormData = z.infer<
  typeof grantFreeSubscriptionSchema
>;

export type GrantTemporaryTrialFormData = z.infer<
  typeof grantTemporaryTrialSchema
>;

const recoverAccountAccessSchema = z
  .object({
    confirmation: z.literal(ADMIN_USER_MANAGEMENT_CONFIRMATION_TEXT),
    evidenceNote: z.string().trim().min(12).max(1_000),
    sourceUserId: z.string().trim().min(1),
    targetUserId: z.string().trim().min(1),
  })
  .strict()
  .refine((value) => value.sourceUserId !== value.targetUserId, {
    path: ['targetUserId'],
  });

export type RecoverAccountAccessFormData = z.infer<
  typeof recoverAccountAccessSchema
>;

/**
 * Parses the admin free-subscription form payload.
 *
 * @param formData Raw browser form payload.
 * @returns Parsed payload or a validation failure.
 */
export function parseGrantFreeSubscriptionFormData(formData: FormData) {
  return grantFreeSubscriptionSchema.safeParse({
    confirmation: formData.get('confirmation'),
    plan: formData.get('plan'),
    userId: formData.get('userId'),
  });
}

/**
 * Parses the admin temporary-trial grant form payload.
 *
 * @param formData Raw browser form payload.
 * @returns Parsed payload or a validation failure.
 */
export function parseGrantTemporaryTrialFormData(formData: FormData) {
  return grantTemporaryTrialSchema.safeParse({
    confirmation: formData.get('confirmation'),
    internalNote: formData.get('internalNote'),
    plan: formData.get('plan'),
    trialDays: formData.get('trialDays'),
    userId: formData.get('userId'),
  });
}

/**
 * Parses the admin account-recovery form payload.
 *
 * @param formData Raw browser form payload.
 * @returns Parsed payload or a validation failure.
 */
export function parseRecoverAccountAccessFormData(formData: FormData) {
  return recoverAccountAccessSchema.safeParse({
    confirmation: formData.get('confirmation'),
    evidenceNote: formData.get('evidenceNote'),
    sourceUserId: formData.get('sourceUserId'),
    targetUserId: formData.get('targetUserId'),
  });
}
