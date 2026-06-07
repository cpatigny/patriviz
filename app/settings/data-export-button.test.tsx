import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type React from 'react';

const assignBrowserLocationMock = jest.fn();
const clearSensitiveActionReturnFromUrlMock = jest.fn();
const requestDataExportReauthActionMock = jest.fn();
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
  requestDataExportReauthAction: requestDataExportReauthActionMock,
}));

describe('DataExportButton', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    global.fetch = jest.fn(async () => ({
      json: async () => ({
        url: '/settings/export?token=download-token',
      }),
      ok: true,
    })) as unknown as typeof fetch;
  });

  it('renders a reauth trigger before data-export auth is ready', async () => {
    const { DataExportButton } = await import('./data-export-button');

    render(<DataExportButton sensitiveAuthReady={false} />);

    expect(
      screen.getByRole('button', { name: /Télécharger mes données/i }),
    ).toBeVisible();
    expect(sensitiveActionDialogMock).toHaveBeenCalledWith(
      expect.objectContaining({
        isVerified: false,
        reauthAction: requestDataExportReauthActionMock,
        reauthReturnPath: '/settings',
        reauthReturnValue: 'settings:data-export',
      }),
    );
  });

  it('requests a one-time URL once data-export auth is ready', async () => {
    const { DataExportButton } = await import('./data-export-button');

    render(<DataExportButton sensitiveAuthReady />);
    fireEvent.click(
      screen.getByRole('button', { name: /Télécharger mes données/i }),
    );

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith('/settings/export', {
        headers: {
          'Content-Type': 'application/json',
        },
        method: 'POST',
      });
    });
    expect(assignBrowserLocationMock).toHaveBeenCalledWith(
      '/settings/export?token=download-token',
    );
  });

  it('auto-starts the tokenized download after a successful reauth return', async () => {
    const { DataExportButton } = await import('./data-export-button');

    render(<DataExportButton sensitiveAuthReady shouldAutoDownload />);

    await waitFor(() => {
      expect(assignBrowserLocationMock).toHaveBeenCalledWith(
        '/settings/export?token=download-token',
      );
    });
    expect(clearSensitiveActionReturnFromUrlMock).toHaveBeenCalledTimes(1);
  });
});
