/**
 * @fileoverview Shared auth domain types used across runtime, services, and
 * tests.
 */

import type { USER_ROLES, USER_STATUSES } from '@/lib/constants/auth';

export type UserRole = (typeof USER_ROLES)[keyof typeof USER_ROLES];
export type UserStatus = (typeof USER_STATUSES)[keyof typeof USER_STATUSES];

export type ProfileSummary = {
  displayName: string | null;
  id: string;
  taxCapitalLossCarryforwards: {
    amount: string;
    notes: string | null;
    taxYear: number;
  }[];
  taxHouseholdStatus: 'COUPLE' | 'SINGLE' | null;
  taxMarginalIncomeRate:
    | 'RATE_0'
    | 'RATE_11'
    | 'RATE_30'
    | 'RATE_41'
    | 'RATE_45'
    | null;
  taxCapitalLossCarryforwardAmount: string | null;
  taxCapitalLossCarryforwardTaxYear: number | null;
};
