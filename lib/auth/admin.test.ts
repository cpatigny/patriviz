import { describe, expect, it } from '@jest/globals';

import { USER_ROLES } from '@/lib/constants/auth';

import { isAdminRole, resolveAdminAccess } from './admin';

describe('admin access helpers', () => {
  it('treats ADMIN as an admin role', () => {
    expect(isAdminRole(USER_ROLES.admin)).toBe(true);
  });

  it('treats OWNER as an admin role', () => {
    expect(isAdminRole(USER_ROLES.owner)).toBe(true);
  });

  it('does not treat USER as an admin role', () => {
    expect(isAdminRole(USER_ROLES.user)).toBe(false);
  });

  it('resolves admin access from the provided role reader', async () => {
    await expect(
      resolveAdminAccess(async () => USER_ROLES.admin, 'owner@example.com'),
    ).resolves.toEqual({
      role: USER_ROLES.admin,
      isAdmin: true,
    });
  });

  it('marks non-admin roles as denied', async () => {
    await expect(
      resolveAdminAccess(async () => USER_ROLES.user, 'brother@example.com'),
    ).resolves.toEqual({
      role: USER_ROLES.user,
      isAdmin: false,
    });
  });
});
