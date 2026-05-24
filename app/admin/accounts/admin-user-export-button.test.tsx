import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';
import type React from 'react';

const clearSensitiveActionReturnFromUrlMock = jest.fn();
const requestAdminUserManagementReauthActionMock = jest.fn();
const sensitiveActionDialogMock = jest.fn(
  ({
    onOpenChange,
    open,
    trigger,
  }: {
    onOpenChange: (open: boolean) => void;
    open: boolean;
    trigger: React.ReactNode;
  }) => (
    <div data-open={String(open)}>
      {trigger}
      <button type="button" onClick={() => onOpenChange(false)}>
        Fermer la verification
      </button>
    </div>
  ),
);

jest.mock('@/components/security/sensitive-action-dialog', () => ({
  SensitiveActionDialog: (
    props: Parameters<typeof sensitiveActionDialogMock>[0],
  ) => sensitiveActionDialogMock(props),
}));

jest.mock('@/components/security/sensitive-action-return', () => ({
  clearSensitiveActionReturnFromUrl: clearSensitiveActionReturnFromUrlMock,
}));

jest.mock('./actions', () => ({
  requestAdminUserManagementReauthAction:
    requestAdminUserManagementReauthActionMock,
}));

describe('AdminUserExportButton', () => {
  const defaultProps = {
    exportHref: '/admin/accounts/user-1/export',
    sensitiveActionReturnPath: '/admin/accounts/user-1',
    sensitiveActionReturnValue: 'admin-user-export',
    sensitiveAuthReady: false,
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders a reauth trigger before sensitive auth is ready', async () => {
    const { AdminUserExportButton } =
      await import('./admin-user-export-button');

    render(<AdminUserExportButton {...defaultProps} />);

    expect(
      screen.getByRole('button', { name: /Exporter les données/i }),
    ).toBeVisible();
    expect(sensitiveActionDialogMock).toHaveBeenCalledWith(
      expect.objectContaining({
        isVerified: false,
        reauthAction: requestAdminUserManagementReauthActionMock,
        reauthReturnPath: '/admin/accounts/user-1',
        reauthReturnValue: 'admin-user-export',
      }),
    );
  });

  it('clears return markers when the reauth dialog closes', async () => {
    const { AdminUserExportButton } =
      await import('./admin-user-export-button');

    render(<AdminUserExportButton {...defaultProps} />);
    fireEvent.click(screen.getByRole('button', { name: /Fermer/i }));

    expect(clearSensitiveActionReturnFromUrlMock).toHaveBeenCalledTimes(1);
  });

  it('renders a direct download link once sensitive auth is ready', async () => {
    const { AdminUserExportButton } =
      await import('./admin-user-export-button');

    render(<AdminUserExportButton {...defaultProps} sensitiveAuthReady />);

    expect(
      screen.getByRole('link', { name: /Exporter les données/i }),
    ).toHaveAttribute('href', '/admin/accounts/user-1/export');
    expect(sensitiveActionDialogMock).not.toHaveBeenCalled();
  });
});
