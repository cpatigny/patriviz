import { fireEvent, render, screen, within } from '@testing-library/react';

import { AppShellDemoMobileMenu } from './app-shell-demo-mobile-menu';

jest.mock('next/navigation', () => ({ usePathname: () => '/demo' }));

it('shows only the two public demo destinations in the app mobile drawer', () => {
  render(<AppShellDemoMobileMenu />);
  fireEvent.click(screen.getByRole('button', { name: 'Ouvrir le menu' }));

  const dialog = screen.getByRole('dialog');
  expect(
    within(dialog).getByRole('link', { name: 'Tableau de bord' }),
  ).toHaveAttribute('href', '/demo');
  expect(within(dialog).getByRole('link', { name: 'Comptes' })).toHaveAttribute(
    'href',
    '/demo/comptes',
  );
  expect(within(dialog).queryByRole('link', { name: 'Paramètres' })).toBeNull();
  expect(within(dialog).queryByText('Se déconnecter')).toBeNull();
});
