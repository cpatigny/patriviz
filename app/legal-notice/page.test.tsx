import { redirect } from 'next/navigation';

import LegalNoticePage from './page';

jest.mock('next/navigation', () => ({ redirect: jest.fn() }));

it('forwards the former professional notice to current privacy information', () => {
  LegalNoticePage();
  expect(redirect).toHaveBeenCalledWith('/privacy-policy');
});
