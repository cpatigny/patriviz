import { describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import type * as DeletePortfolioAccountButtonModule from './delete-portfolio-account-button';

jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: jest.fn(),
    refresh: jest.fn(),
  }),
}));

jest.mock('./actions', () => ({
  deletePortfolioAccountAction: jest.fn(),
}));

describe('DeletePortfolioAccountButton', () => {
  it('keeps the linked-data warning below the destructive action', () => {
    const { DeletePortfolioAccountButton } = jest.requireActual<{
      DeletePortfolioAccountButton: typeof DeletePortfolioAccountButtonModule.DeletePortfolioAccountButton;
    }>('./delete-portfolio-account-button');

    render(
      <DeletePortfolioAccountButton
        accountId="account-1"
        accountName="LDDS"
        hasLinkedData
      />,
    );

    const deleteButton = screen.getByRole('button', {
      name: 'Supprimer définitivement',
    });
    const warning = screen.getByText('Suppression impossible');

    expect(deleteButton).toBeDisabled();
    expect(deleteButton.parentElement).toHaveClass('items-start');
    expect(deleteButton.parentElement).not.toHaveClass('sm:items-end');
    expect(deleteButton.compareDocumentPosition(warning)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
  });
});
