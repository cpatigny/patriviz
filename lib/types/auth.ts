/**
 * @fileoverview Shared auth domain types used across runtime, services, and
 * tests.
 */

import type { USER_ROLES } from '@/lib/constants/auth';

export type UserRole = (typeof USER_ROLES)[keyof typeof USER_ROLES];

export type ProfileSummary = {
  displayName: string | null;
  id: string;
  taxHouseholdStatus: 'COUPLE' | 'SINGLE' | null;
};

export type AllowlistEntry = {
  id: string;
  email: string;
  note: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type AllowlistEntryIdentifier = {
  id: string;
  email: string;
};
