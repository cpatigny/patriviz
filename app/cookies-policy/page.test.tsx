import { redirect } from 'next/navigation';

import CookiesPolicyPage from './page';

jest.mock('next/navigation', () => ({ redirect: jest.fn() }));

it('forwards the former cookie page to its public privacy section', () => {
  CookiesPolicyPage();
  expect(redirect).toHaveBeenCalledWith('/privacy-policy');
});
