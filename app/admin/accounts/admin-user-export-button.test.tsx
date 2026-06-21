import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type React from 'react';

const assignBrowserLocationMock = jest.fn();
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

jest.mock('@/lib/browser/browser-apis', () => ({
  assignBrowserLocation: assignBrowserLocationMock,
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
    global.fetch = jest.fn(async () => ({
      json: async () => ({
        url: '/admin/accounts/user-1/export?token=download-token',
      }),
      ok: true,
    })) as unknown as typeof fetch;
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

  it('requests a one-time URL once sensitive auth is ready', async () => {
    const { AdminUserExportButton } =
      await import('./admin-user-export-button');

    render(<AdminUserExportButton {...defaultProps} sensitiveAuthReady />);
    fireEvent.click(
      screen.getByRole('button', { name: /Exporter les données/i }),
    );

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        '/admin/accounts/user-1/export',
        {
          headers: {
            'Content-Type': 'application/json',
          },
          method: 'POST',
        },
      );
    });
    expect(assignBrowserLocationMock).toHaveBeenCalledWith(
      '/admin/accounts/user-1/export?token=download-token',
    );
    expect(sensitiveActionDialogMock).not.toHaveBeenCalled();
  });

  it('reopens reauth when the one-time sensitive auth was already consumed', async () => {
    global.fetch = jest.fn(async () => ({
      json: async () => ({ message: 'Forbidden' }),
      ok: false,
      status: 403,
    })) as unknown as typeof fetch;
    const { AdminUserExportButton } =
      await import('./admin-user-export-button');

    render(<AdminUserExportButton {...defaultProps} sensitiveAuthReady />);
    fireEvent.click(screen.getByRole('button'));

    await waitFor(() => {
      expect(sensitiveActionDialogMock).toHaveBeenLastCalledWith(
        expect.objectContaining({
          isVerified: false,
          open: true,
          reauthReturnValue: 'admin-user-export',
        }),
      );
    });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows the server error instead of reauth for non-auth failures', async () => {
    global.fetch = jest.fn(async () => ({
      json: async () => ({ message: 'Trop de tentatives.' }),
      ok: false,
      status: 429,
    })) as unknown as typeof fetch;
    const { AdminUserExportButton } =
      await import('./admin-user-export-button');

    render(<AdminUserExportButton {...defaultProps} sensitiveAuthReady />);
    fireEvent.click(screen.getByRole('button'));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Export indisponible. Trop de tentatives. Réessayez plus tard.',
    );
    expect(sensitiveActionDialogMock).not.toHaveBeenCalled();
  });

  it('auto-starts the tokenized download after a successful reauth return', async () => {
    const { AdminUserExportButton } =
      await import('./admin-user-export-button');

    render(
      <AdminUserExportButton
        {...defaultProps}
        sensitiveAuthReady
        shouldAutoDownload
      />,
    );

    await waitFor(() => {
      expect(assignBrowserLocationMock).toHaveBeenCalledWith(
        '/admin/accounts/user-1/export?token=download-token',
      );
    });
    expect(clearSensitiveActionReturnFromUrlMock).toHaveBeenCalledTimes(1);
  });
});
