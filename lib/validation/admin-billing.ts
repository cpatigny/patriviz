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

export type GrantFreeSubscriptionFormData = z.infer<
  typeof grantFreeSubscriptionSchema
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
