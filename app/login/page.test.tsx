import { redirect } from 'next/navigation';

import LoginPage from './page';

jest.mock('next/navigation', () => ({ redirect: jest.fn() }));

describe('legacy login route', () => {
  it('redirects to the single public entry', async () => {
    await LoginPage({ searchParams: Promise.resolve({}) });
    expect(redirect).toHaveBeenCalledWith('/');
  });

  it('preserves an access denied explanation', async () => {
    await LoginPage({
      searchParams: Promise.resolve({ error: 'AccessDenied' }),
    });
    expect(redirect).toHaveBeenCalledWith('/?error=AccessDenied');
  });
});
