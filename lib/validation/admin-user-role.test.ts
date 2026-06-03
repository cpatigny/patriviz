import { describe, expect, it } from '@jest/globals';

import {
  ADMIN_BILLING_OPERATION_REASONS,
  ADMIN_BILLING_OPERATION_REFUND_POLICIES,
} from '@/lib/constants/admin-billing';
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
    formData.set('banReason', ADMIN_BILLING_OPERATION_REASONS.termsViolation);
    formData.set('confirmation', ' viewer@example.com ');
    formData.set('internalNote', '  comportement confirme ');
    formData.set(
      'refundPolicy',
      ADMIN_BILLING_OPERATION_REFUND_POLICIES.proratedRefund,
    );
    formData.set('userId', ' user-1 ');
    formData.set('status', USER_STATUSES.banned);

    expect(parseUpdateAdminUserStatusFormData(formData)).toEqual({
      data: {
        banReason: ADMIN_BILLING_OPERATION_REASONS.termsViolation,
        confirmation: 'viewer@example.com',
        internalNote: 'comportement confirme',
        refundPolicy: ADMIN_BILLING_OPERATION_REFUND_POLICIES.proratedRefund,
        status: USER_STATUSES.banned,
        userId: 'user-1',
      },
      ok: true,
    });
  });

  it('returns a normalized reactivation payload without ban metadata', () => {
    const formData = new FormData();
    formData.set('confirmation', ' viewer@example.com ');
    formData.set('userId', ' user-1 ');
    formData.set('status', USER_STATUSES.active);

    expect(parseUpdateAdminUserStatusFormData(formData)).toEqual({
      data: {
        banReason: null,
        confirmation: 'viewer@example.com',
        internalNote: null,
        refundPolicy: ADMIN_BILLING_OPERATION_REFUND_POLICIES.notApplicable,
        status: USER_STATUSES.active,
        userId: 'user-1',
      },
      ok: true,
    });
  });

  it('rejects bans without a standard reason', () => {
    const formData = new FormData();
    formData.set('confirmation', 'viewer@example.com');
    formData.set(
      'refundPolicy',
      ADMIN_BILLING_OPERATION_REFUND_POLICIES.proratedRefund,
    );
    formData.set('userId', 'user-1');
    formData.set('status', USER_STATUSES.banned);

    expect(parseUpdateAdminUserStatusFormData(formData)).toEqual({
      code: UPDATE_ADMIN_USER_STATUS_ERRORS.invalidReason,
      ok: false,
    });
  });

  it('rejects no-refund ban exceptions without an internal note', () => {
    const formData = new FormData();
    formData.set(
      'banReason',
      ADMIN_BILLING_OPERATION_REASONS.fraudOrPaymentAbuse,
    );
    formData.set('confirmation', 'viewer@example.com');
    formData.set(
      'refundPolicy',
      ADMIN_BILLING_OPERATION_REFUND_POLICIES.noRefund,
    );
    formData.set('userId', 'user-1');
    formData.set('status', USER_STATUSES.banned);

    expect(parseUpdateAdminUserStatusFormData(formData)).toEqual({
      code: UPDATE_ADMIN_USER_STATUS_ERRORS.invalidInternalNote,
      ok: false,
    });
  });

  it('rejects no-refund ban exceptions for non-critical reasons', () => {
    const formData = new FormData();
    formData.set('banReason', ADMIN_BILLING_OPERATION_REASONS.termsViolation);
    formData.set('confirmation', 'viewer@example.com');
    formData.set('internalNote', 'Decision support');
    formData.set(
      'refundPolicy',
      ADMIN_BILLING_OPERATION_REFUND_POLICIES.noRefund,
    );
    formData.set('userId', 'user-1');
    formData.set('status', USER_STATUSES.banned);

    expect(parseUpdateAdminUserStatusFormData(formData)).toEqual({
      code: UPDATE_ADMIN_USER_STATUS_ERRORS.invalidRefundPolicy,
      ok: false,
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
