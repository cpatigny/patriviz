import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type * as MutationDialogModule from './use-account-detail-mutation-dialog';

const refreshMock = jest.fn();

jest.mock('next/navigation', () => ({
  useRouter: () => ({
    refresh: refreshMock,
  }),
}));

describe('useAccountDetailMutationDialog', () => {
  it('closes before running follow-up work and refreshing the route', async () => {
    const { useAccountDetailMutationDialog } =
      await import('./use-account-detail-mutation-dialog');
    const events: string[] = [];
    const onOpenChange = jest.fn((open: boolean) => {
      events.push(`open:${open}`);
    });
    const afterClose = jest.fn(() => {
      events.push('afterClose');
    });
    const beforeRefresh = jest.fn(() => {
      events.push('beforeRefresh');
    });
    refreshMock.mockImplementation(() => {
      events.push('refresh');
    });

    render(
      <ControlledMutationDialogProbe
        afterClose={afterClose}
        beforeRefresh={beforeRefresh}
        onOpenChange={onOpenChange}
        useMutationDialog={useAccountDetailMutationDialog}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'success' }));

    await waitFor(() => expect(refreshMock).toHaveBeenCalledTimes(1));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(afterClose).toHaveBeenCalledTimes(1);
    expect(beforeRefresh).toHaveBeenCalledTimes(1);
    expect(events).toEqual([
      'open:false',
      'afterClose',
      'beforeRefresh',
      'refresh',
    ]);
  });
});

function ControlledMutationDialogProbe({
  afterClose,
  beforeRefresh,
  onOpenChange,
  useMutationDialog,
}: {
  afterClose: () => void;
  beforeRefresh: () => void;
  onOpenChange: (open: boolean) => void;
  useMutationDialog: typeof MutationDialogModule.useAccountDetailMutationDialog;
}) {
  const { closeAndRefresh } = useMutationDialog({
    onOpenChange,
    open: true,
  });

  return (
    <button
      type="button"
      onClick={() => closeAndRefresh(afterClose, { beforeRefresh })}
    >
      success
    </button>
  );
}
