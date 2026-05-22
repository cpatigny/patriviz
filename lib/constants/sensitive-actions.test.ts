import { describe, expect, it } from '@jest/globals';

import {
  getAdminUserForceSignOutSensitiveAction,
  getAdminUserDeletionSensitiveAction,
  getAdminUserRoleSensitiveAction,
  getAdminUserStatusSensitiveAction,
  normalizeSensitiveActionReturnValue,
  SETTINGS_ACCOUNT_DELETION_SENSITIVE_ACTION,
} from './sensitive-actions';

describe('sensitive action return constants', () => {
  it('builds stable UI return markers for sensitive dialogs', () => {
    expect(getAdminUserRoleSensitiveAction('user-1')).toBe(
      'admin-user-role:user-1',
    );
    expect(getAdminUserStatusSensitiveAction('user-1')).toBe(
      'admin-user-status:user-1',
    );
    expect(getAdminUserForceSignOutSensitiveAction('user-1')).toBe(
      'admin-user-sign-out:user-1',
    );
    expect(getAdminUserDeletionSensitiveAction('user-1')).toBe(
      'admin-user-delete:user-1',
    );
    expect(SETTINGS_ACCOUNT_DELETION_SENSITIVE_ACTION).toBe(
      'settings:delete-account',
    );
  });

  it('rejects unsafe values before reflecting them in callback URLs', () => {
    expect(normalizeSensitiveActionReturnValue(null)).toBeNull();
    expect(normalizeSensitiveActionReturnValue('')).toBeNull();
    expect(normalizeSensitiveActionReturnValue('https://evil.test')).toBeNull();
    expect(normalizeSensitiveActionReturnValue('admin-user-role:user-1')).toBe(
      'admin-user-role:user-1',
    );
    expect(
      normalizeSensitiveActionReturnValue('admin-user-sign-out:user-1'),
    ).toBe('admin-user-sign-out:user-1');
    expect(
      normalizeSensitiveActionReturnValue('admin-user-delete:user-1'),
    ).toBe('admin-user-delete:user-1');
  });
});
