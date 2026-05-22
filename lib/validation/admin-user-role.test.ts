import { describe, expect, it } from '@jest/globals';

import { USER_ROLES, USER_STATUSES } from '@/lib/constants/auth';

import {
  DELETE_ADMIN_USER_ERRORS,
  FORCE_SIGN_OUT_ADMIN_USER_ERRORS,
  parseDeleteAdminUserFormData,
  parseForceSignOutAdminUserFormData,
  parseUpdateAdminUserRoleFormData,
  parseUpdateAdminUserStatusFormData,
  UPDATE_ADMIN_USER_ROLE_ERRORS,
  UPDATE_ADMIN_USER_STATUS_ERRORS,
} from './admin-user-role';

describe('parseUpdateAdminUserRoleFormData', () => {
  it('returns a normalized user role update payload', () => {
    const formData = new FormData();
    formData.set('confirmation', ' owner@example.com ');
    formData.set('userId', ' user-1 ');
    formData.set('role', USER_ROLES.admin);

    expect(parseUpdateAdminUserRoleFormData(formData)).toEqual({
      data: {
        confirmation: 'owner@example.com',
        role: USER_ROLES.admin,
        userId: 'user-1',
      },
      ok: true,
    });
  });

  it('rejects missing target users', () => {
    const formData = new FormData();
    formData.set('confirmation', 'owner@example.com');
    formData.set('role', USER_ROLES.admin);

    expect(parseUpdateAdminUserRoleFormData(formData)).toEqual({
      code: UPDATE_ADMIN_USER_ROLE_ERRORS.invalidUserId,
      ok: false,
    });
  });

  it('rejects unsupported roles', () => {
    const formData = new FormData();
    formData.set('confirmation', 'owner@example.com');
    formData.set('userId', 'user-1');
    formData.set('role', 'OWNER');

    expect(parseUpdateAdminUserRoleFormData(formData)).toEqual({
      code: UPDATE_ADMIN_USER_ROLE_ERRORS.invalidRole,
      ok: false,
    });
  });

  it('rejects owner role changes from the admin form', () => {
    const formData = new FormData();
    formData.set('confirmation', 'owner@example.com');
    formData.set('userId', 'user-1');
    formData.set('role', USER_ROLES.owner);

    expect(parseUpdateAdminUserRoleFormData(formData)).toEqual({
      code: UPDATE_ADMIN_USER_ROLE_ERRORS.invalidRole,
      ok: false,
    });
  });

  it('rejects missing confirmation text', () => {
    const formData = new FormData();
    formData.set('userId', 'user-1');
    formData.set('role', USER_ROLES.admin);

    expect(parseUpdateAdminUserRoleFormData(formData)).toEqual({
      code: UPDATE_ADMIN_USER_ROLE_ERRORS.invalidConfirmation,
      ok: false,
    });
  });
});

describe('parseForceSignOutAdminUserFormData', () => {
  it('returns a normalized force sign-out payload', () => {
    const formData = new FormData();
    formData.set('confirmation', ' CONFIRMER ');
    formData.set('userId', ' user-1 ');

    expect(parseForceSignOutAdminUserFormData(formData)).toEqual({
      data: {
        confirmation: 'CONFIRMER',
        userId: 'user-1',
      },
      ok: true,
    });
  });

  it('rejects missing target users', () => {
    const formData = new FormData();
    formData.set('confirmation', 'CONFIRMER');

    expect(parseForceSignOutAdminUserFormData(formData)).toEqual({
      code: FORCE_SIGN_OUT_ADMIN_USER_ERRORS.invalidUserId,
      ok: false,
    });
  });

  it('rejects missing confirmation text', () => {
    const formData = new FormData();
    formData.set('userId', 'user-1');

    expect(parseForceSignOutAdminUserFormData(formData)).toEqual({
      code: FORCE_SIGN_OUT_ADMIN_USER_ERRORS.invalidConfirmation,
      ok: false,
    });
  });
});

describe('parseDeleteAdminUserFormData', () => {
  it('returns a normalized account deletion payload', () => {
    const formData = new FormData();
    formData.set('confirmation', ' SUPPRIMER ');
    formData.set('userId', ' user-1 ');

    expect(parseDeleteAdminUserFormData(formData)).toEqual({
      data: {
        confirmation: 'SUPPRIMER',
        userId: 'user-1',
      },
      ok: true,
    });
  });

  it('rejects missing target users', () => {
    const formData = new FormData();
    formData.set('confirmation', 'SUPPRIMER');

    expect(parseDeleteAdminUserFormData(formData)).toEqual({
      code: DELETE_ADMIN_USER_ERRORS.invalidUserId,
      ok: false,
    });
  });

  it('rejects missing confirmation text', () => {
    const formData = new FormData();
    formData.set('userId', 'user-1');

    expect(parseDeleteAdminUserFormData(formData)).toEqual({
      code: DELETE_ADMIN_USER_ERRORS.invalidConfirmation,
      ok: false,
    });
  });
});

describe('parseUpdateAdminUserStatusFormData', () => {
  it('returns a normalized user status update payload', () => {
    const formData = new FormData();
    formData.set('confirmation', ' viewer@example.com ');
    formData.set('userId', ' user-1 ');
    formData.set('status', USER_STATUSES.banned);

    expect(parseUpdateAdminUserStatusFormData(formData)).toEqual({
      data: {
        confirmation: 'viewer@example.com',
        status: USER_STATUSES.banned,
        userId: 'user-1',
      },
      ok: true,
    });
  });

  it('rejects missing target users', () => {
    const formData = new FormData();
    formData.set('confirmation', 'viewer@example.com');
    formData.set('status', USER_STATUSES.banned);

    expect(parseUpdateAdminUserStatusFormData(formData)).toEqual({
      code: UPDATE_ADMIN_USER_STATUS_ERRORS.invalidUserId,
      ok: false,
    });
  });

  it('rejects unsupported statuses', () => {
    const formData = new FormData();
    formData.set('confirmation', 'viewer@example.com');
    formData.set('userId', 'user-1');
    formData.set('status', 'DISABLED');

    expect(parseUpdateAdminUserStatusFormData(formData)).toEqual({
      code: UPDATE_ADMIN_USER_STATUS_ERRORS.invalidStatus,
      ok: false,
    });
  });

  it('rejects missing confirmation text', () => {
    const formData = new FormData();
    formData.set('userId', 'user-1');
    formData.set('status', USER_STATUSES.active);

    expect(parseUpdateAdminUserStatusFormData(formData)).toEqual({
      code: UPDATE_ADMIN_USER_STATUS_ERRORS.invalidConfirmation,
      ok: false,
    });
  });
});
