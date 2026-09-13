/** @fileoverview Minimal read-only contracts for administrative withdrawal tracking. */

import type { WithdrawalStatus } from './withdrawal';

/** Optional filters; user/profile identifiers intersect when both are supplied. */
export type AdminWithdrawalFilters = {
  query?: string;
  status?: WithdrawalStatus;
  attention?: boolean;
  after?: string;
  userId?: string;
  profileId?: string;
  limit?: number;
};

/** Retained declaration metadata, excluding evidence bodies and processing secrets. */
export type AdminWithdrawalSummary = {
  id: string;
  userId: string;
  profileId: string;
  name: string;
  email: string;
  subscriptionId: string;
  concludedAt: Date;
  submittedAt: Date;
  deadlineAt: Date;
  canceledAt: Date | null;
  paymentPlanAt: Date | null;
  status: WithdrawalStatus;
  errorCode: string | null;
  emailStatus: string;
  emailSentAt: Date | null;
  emailLastAttemptAt: Date | null;
  /** An undeleted user still exists with this exact historical user/profile identity. */
  accountExists: boolean;
  refunds: Array<{
    id: string;
    amountCents: number;
    currency: string;
    status: string;
    stripeRefundId: string | null;
  }>;
};

/** Stable descending page; the opaque continuation is bound to its filters. */
export type AdminWithdrawalPage = {
  items: AdminWithdrawalSummary[];
  nextCursor: string | null;
};
