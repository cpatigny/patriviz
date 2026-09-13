/** @fileoverview Validates the withdrawal receipt returned to browser clients. */
import { z } from 'zod';
import type { WithdrawalReceipt } from '@/lib/types/withdrawal';

const receiptSchema = z.object({
  id: z.string().min(1).max(100),
  status: z.enum([
    'ACCEPTED',
    'PROCESSING',
    'PENDING_REFUND',
    'COMPLETED',
    'MANUAL_REVIEW',
  ]),
  submittedAt: z.coerce.date(),
  concludedAt: z.coerce.date(),
  deadlineAt: z.coerce.date(),
  name: z.string(),
  email: z.email(),
  receiptText: z.string(),
  refundAmountCents: z.number().int().nonnegative(),
  refundCurrency: z.string().nullable(),
  emailStatus: z.string(),
  contractReference: z.string(),
});

/**
 * Parses an untrusted response without asserting it has the receipt contract.
 * @param input Decoded API response.
 * @returns A validated receipt, or null if the response is incomplete.
 */
export function parseWithdrawalResponse(
  input: unknown,
): WithdrawalReceipt | null {
  const parsed = z.object({ withdrawal: receiptSchema }).safeParse(input);
  return parsed.success ? parsed.data.withdrawal : null;
}
