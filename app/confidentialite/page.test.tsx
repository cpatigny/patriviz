import { describe, expect, it, jest } from '@jest/globals';

import { APP_ROUTES } from '@/lib/constants/routes';

const permanentRedirectMock = jest.fn<(href: string) => never>();

jest.mock('next/navigation', () => ({
  permanentRedirect: permanentRedirectMock,
}));

describe('LegacyPrivacyPolicyPage', () => {
  it('redirects the old French route to the canonical privacy policy route', async () => {
    permanentRedirectMock.mockImplementation(() => {
      throw new Error('REDIRECT_PRIVACY_POLICY');
    });
    const { default: LegacyPrivacyPolicyPage } = await import('./page');

    expect(() => LegacyPrivacyPolicyPage()).toThrow('REDIRECT_PRIVACY_POLICY');
    expect(permanentRedirectMock).toHaveBeenCalledWith(APP_ROUTES.privacy);
  });
});
