import { describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';

jest.mock('./actions', () => ({
  addAllowedGoogleEmailAction: jest.fn(),
  updateAllowedGoogleEmailAction: jest.fn(),
  removeAllowedGoogleEmailAction: jest.fn(),
}));
jest.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: jest.fn() }),
}));

describe('AllowedEmailsClient', () => {
  it('shows the configured owner without a removal control', async () => {
    const { AllowedEmailsClient } = await import('./allowed-emails-client');
    render(
      <AllowedEmailsClient
        entries={[
          {
            id: 'configured-owner',
            email: 'owner@example.com',
            isOwner: true,
            createdAt: null,
          },
        ]}
      />,
    );

    expect(screen.getByText('owner@example.com')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /retirer/i })).toBeNull();
    expect(
      screen.getByRole('textbox', { name: /adresse google/i }),
    ).toBeInTheDocument();
  });
});
