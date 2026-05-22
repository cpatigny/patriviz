/**
 * @fileoverview Runtime validation for admin user-management mutations.
 */

import { USER_ROLES, USER_STATUSES } from '@/lib/constants/auth';
import type { UserRole, UserStatus } from '@/lib/types/auth';

export const UPDATE_ADMIN_USER_ROLE_ERRORS = {
  invalidConfirmation: 'INVALID_CONFIRMATION',
  invalidRole: 'INVALID_ROLE',
  invalidUserId: 'INVALID_USER_ID',
} as const;

export const UPDATE_ADMIN_USER_STATUS_ERRORS = {
  invalidConfirmation: 'INVALID_CONFIRMATION',
  invalidStatus: 'INVALID_STATUS',
  invalidUserId: 'INVALID_USER_ID',
} as const;

export const FORCE_SIGN_OUT_ADMIN_USER_ERRORS = {
  invalidConfirmation: 'INVALID_CONFIRMATION',
  invalidUserId: 'INVALID_USER_ID',
} as const;

export const DELETE_ADMIN_USER_ERRORS = {
  invalidConfirmation: 'INVALID_CONFIRMATION',
  invalidUserId: 'INVALID_USER_ID',
} as const;

export type UpdateAdminUserRolePayload = {
  confirmation: string;
  role: UserRole;
  userId: string;
};

export type UpdateAdminUserStatusPayload = {
  confirmation: string;
  status: UserStatus;
  userId: string;
};

export type ForceSignOutAdminUserPayload = {
  confirmation: string;
  userId: string;
};

export type DeleteAdminUserPayload = ForceSignOutAdminUserPayload;

/**
 * Parses the role-management form submitted from the admin accounts page.
 *
 * @param formData Raw browser form payload.
 * @returns Validated target user id and target role, or a stable error code.
 */
export function parseUpdateAdminUserRoleFormData(formData: FormData):
  | { data: UpdateAdminUserRolePayload; ok: true }
  | {
      code:
        | typeof UPDATE_ADMIN_USER_ROLE_ERRORS.invalidConfirmation
        | typeof UPDATE_ADMIN_USER_ROLE_ERRORS.invalidRole
        | typeof UPDATE_ADMIN_USER_ROLE_ERRORS.invalidUserId;
      ok: false;
    } {
  const userId = parseRequiredFormString(formData.get('userId'));
  const role = formData.get('role');
  const confirmation = parseRequiredFormString(formData.get('confirmation'));

  if (!userId) {
    return {
      code: UPDATE_ADMIN_USER_ROLE_ERRORS.invalidUserId,
      ok: false,
    };
  }

  if (role !== USER_ROLES.user && role !== USER_ROLES.admin) {
    return {
      code: UPDATE_ADMIN_USER_ROLE_ERRORS.invalidRole,
      ok: false,
    };
  }

  if (!confirmation) {
    return {
      code: UPDATE_ADMIN_USER_ROLE_ERRORS.invalidConfirmation,
      ok: false,
    };
  }

  return {
    data: {
      confirmation,
      role,
      userId,
    },
    ok: true,
  };
}

/**
 * Parses the status-management form submitted from the admin accounts page.
 *
 * @param formData Raw browser form payload.
 * @returns Validated target user id and target status, or a stable error code.
 */
export function parseUpdateAdminUserStatusFormData(formData: FormData):
  | { data: UpdateAdminUserStatusPayload; ok: true }
  | {
      code:
        | typeof UPDATE_ADMIN_USER_STATUS_ERRORS.invalidConfirmation
        | typeof UPDATE_ADMIN_USER_STATUS_ERRORS.invalidStatus
        | typeof UPDATE_ADMIN_USER_STATUS_ERRORS.invalidUserId;
      ok: false;
    } {
  const userId = parseRequiredFormString(formData.get('userId'));
  const status = formData.get('status');
  const confirmation = parseRequiredFormString(formData.get('confirmation'));

  if (!userId) {
    return {
      code: UPDATE_ADMIN_USER_STATUS_ERRORS.invalidUserId,
      ok: false,
    };
  }

  if (status !== USER_STATUSES.active && status !== USER_STATUSES.banned) {
    return {
      code: UPDATE_ADMIN_USER_STATUS_ERRORS.invalidStatus,
      ok: false,
    };
  }

  if (!confirmation) {
    return {
      code: UPDATE_ADMIN_USER_STATUS_ERRORS.invalidConfirmation,
      ok: false,
    };
  }

  return {
    data: {
      confirmation,
      status,
      userId,
    },
    ok: true,
  };
}

/**
 * Parses the force-sign-out form submitted from the admin accounts page.
 *
 * @param formData Raw browser form payload.
 * @returns Validated target user id and confirmation, or a stable error code.
 */
export function parseForceSignOutAdminUserFormData(formData: FormData):
  | { data: ForceSignOutAdminUserPayload; ok: true }
  | {
      code:
        | typeof FORCE_SIGN_OUT_ADMIN_USER_ERRORS.invalidConfirmation
        | typeof FORCE_SIGN_OUT_ADMIN_USER_ERRORS.invalidUserId;
      ok: false;
    } {
  const userId = parseRequiredFormString(formData.get('userId'));
  const confirmation = parseRequiredFormString(formData.get('confirmation'));

  if (!userId) {
    return {
      code: FORCE_SIGN_OUT_ADMIN_USER_ERRORS.invalidUserId,
      ok: false,
    };
  }

  if (!confirmation) {
    return {
      code: FORCE_SIGN_OUT_ADMIN_USER_ERRORS.invalidConfirmation,
      ok: false,
    };
  }

  return {
    data: {
      confirmation,
      userId,
    },
    ok: true,
  };
}

/**
 * Parses the admin account-deletion form submitted from the user detail page.
 *
 * @param formData Raw browser form payload.
 * @returns Validated target user id and confirmation, or a stable error code.
 */
export function parseDeleteAdminUserFormData(formData: FormData):
  | { data: DeleteAdminUserPayload; ok: true }
  | {
      code:
        | typeof DELETE_ADMIN_USER_ERRORS.invalidConfirmation
        | typeof DELETE_ADMIN_USER_ERRORS.invalidUserId;
      ok: false;
    } {
  const userId = parseRequiredFormString(formData.get('userId'));
  const confirmation = parseRequiredFormString(formData.get('confirmation'));

  if (!userId) {
    return {
      code: DELETE_ADMIN_USER_ERRORS.invalidUserId,
      ok: false,
    };
  }

  if (!confirmation) {
    return {
      code: DELETE_ADMIN_USER_ERRORS.invalidConfirmation,
      ok: false,
    };
  }

  return {
    data: {
      confirmation,
      userId,
    },
    ok: true,
  };
}

function parseRequiredFormString(value: FormDataEntryValue | null) {
  if (typeof value !== 'string') {
    return null;
  }

  const trimmedValue = value.trim();

  return trimmedValue.length > 0 ? trimmedValue : null;
}
