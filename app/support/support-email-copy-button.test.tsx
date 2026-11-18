import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { SupportEmailCopyButton } from './support-email-copy-button';

describe('SupportEmailCopyButton', () => {
  it('copies the support email address and shows copied feedback', async () => {
    const writeTextMock = jest
      .fn<(text: string) => Promise<void>>()
      .mockResolvedValue();
    Object.assign(navigator, {
      clipboard: {
        writeText: writeTextMock,
      },
    });

    render(<SupportEmailCopyButton email="clementpatigny.pro@gmail.com" />);

    fireEvent.click(
      screen.getByRole('button', { name: 'Copier l’adresse support' }),
    );

    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledWith(
        'clementpatigny.pro@gmail.com',
      );
    });
    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: 'Adresse support copiée' }),
      ).toBeVisible();
    });
  });
});
