import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { AdminCopyIdentifierButton } from './admin-copy-identifier-button';

describe('AdminCopyIdentifierButton', () => {
  it('copies the identifier and shows copied feedback', async () => {
    const writeTextMock = jest
      .fn<(text: string) => Promise<void>>()
      .mockResolvedValue();
    Object.assign(navigator, {
      clipboard: {
        writeText: writeTextMock,
      },
    });

    render(<AdminCopyIdentifierButton label="ID utilisateur" value="user-1" />);

    fireEvent.click(
      screen.getByRole('button', { name: 'Copier ID utilisateur' }),
    );

    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledWith('user-1');
    });
    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: 'ID utilisateur copié' }),
      ).toBeVisible();
    });
  });
});
