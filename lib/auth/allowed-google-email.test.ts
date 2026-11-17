import { describe, expect, it, jest } from '@jest/globals';

import { resolveAllowedGoogleEmail } from './allowed-google-email';

describe('resolveAllowedGoogleEmail', () => {
  const ownerEmail = 'owner@example.com';

  it('always permits the configured owner even with an empty invitation list', async () => {
    const hasInvitation = jest.fn(async () => false);

    await expect(
      resolveAllowedGoogleEmail(
        ' OWNER@example.com ',
        ownerEmail,
        hasInvitation,
      ),
    ).resolves.toBe(true);
    expect(hasInvitation).not.toHaveBeenCalled();
  });

  it('permits an invited address using its normalized email', async () => {
    const hasInvitation = jest.fn(async (email: string) => {
      void email;
      return true;
    });

    await expect(
      resolveAllowedGoogleEmail(
        ' Friend@Example.com ',
        ownerEmail,
        hasInvitation,
      ),
    ).resolves.toBe(true);
    expect(hasInvitation).toHaveBeenCalledWith('friend@example.com');
  });

  it('refuses an existing but uninvited address and a missing email', async () => {
    const hasInvitation = jest.fn(async () => false);

    await expect(
      resolveAllowedGoogleEmail('old@example.com', ownerEmail, hasInvitation),
    ).resolves.toBe(false);
    await expect(
      resolveAllowedGoogleEmail(null, ownerEmail, hasInvitation),
    ).resolves.toBe(false);
  });
});
