import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';

import type { ProfileDisplayNameFormState } from './actions';

const updateProfileDisplayNameActionMock = jest.fn(
  async (): Promise<ProfileDisplayNameFormState> => ({
    displayNameError: null,
    message: 'Nom dans Patriviz mis à jour.',
    status: 'success',
  }),
);

jest.mock('./actions', () => ({
  updateProfileDisplayNameAction: updateProfileDisplayNameActionMock,
}));

describe('ProfileDisplayNameForm', () => {
  it('renders the editable display name with provider fallback help', async () => {
    const { ProfileDisplayNameForm } =
      await import('./profile-display-name-form');

    render(
      <ProfileDisplayNameForm
        fallbackName="Google Owner"
        initialDisplayName="Alice"
      />,
    );

    expect(
      screen.getByRole('textbox', { name: /Nom dans Patriviz/i }),
    ).toHaveValue('Alice');
    expect(screen.getByPlaceholderText('Google Owner')).toBeVisible();
    expect(
      screen.getByText(/utiliser le nom de votre compte Google/i),
    ).toBeVisible();
  });

  it('submits the current display name', async () => {
    const { ProfileDisplayNameForm } =
      await import('./profile-display-name-form');

    const { container } = render(
      <ProfileDisplayNameForm fallbackName={null} initialDisplayName={null} />,
    );

    fireEvent.change(
      screen.getByRole('textbox', { name: /Nom dans Patriviz/i }),
      {
        target: { value: 'Alice Martin' },
      },
    );
    fireEvent.submit(container.querySelector('form')!);

    expect(updateProfileDisplayNameActionMock).toHaveBeenCalled();
  });
});
