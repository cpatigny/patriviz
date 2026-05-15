import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';
import type * as RemoveAllowlistEntryButtonModule from './remove-allowlist-entry-button';

jest.mock('next/navigation', () => ({
  useRouter: () => ({
    refresh: jest.fn(),
  }),
}));

jest.mock('@/lib/hooks/use-action-state-feedback', () => ({
  useActionStateFeedback: jest.fn(),
}));

jest.mock('./actions', () => ({
  removeAllowlistEntryAction: jest.fn(),
}));

describe('RemoveAllowlistEntryButton', () => {
  it('prevents opening the confirmation dialog for the current admin entry', () => {
    const { RemoveAllowlistEntryButton } = jest.requireActual<{
      RemoveAllowlistEntryButton: typeof RemoveAllowlistEntryButtonModule.RemoveAllowlistEntryButton;
    }>('./remove-allowlist-entry-button');

    render(
      <RemoveAllowlistEntryButton entryId="owner-entry" isCurrentAdminEntry />,
    );

    const removeButtons = screen.getAllByRole('button', { name: /Supprimer/ });

    expect(removeButtons).toHaveLength(2);
    for (const button of removeButtons) {
      expect(button).toHaveAttribute('aria-disabled', 'true');
    }

    const firstRemoveButton = removeButtons[0];
    if (!firstRemoveButton) {
      throw new Error('Expected a remove button');
    }

    fireEvent.click(firstRemoveButton);

    expect(
      screen.queryByText('Supprimer cette adresse autorisée ?'),
    ).not.toBeInTheDocument();
  });
});
