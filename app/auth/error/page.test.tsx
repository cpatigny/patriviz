import { redirect } from 'next/navigation';

import AuthErrorPage from './page';

jest.mock('next/navigation', () => ({ redirect: jest.fn() }));

it('returns OAuth errors to the only public entry', () => {
  AuthErrorPage();
  expect(redirect).toHaveBeenCalledWith('/?error=AccessDenied');
});
