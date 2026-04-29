import {
  APP_NAVIGATION_ITEMS,
  isAppNavigationItemActive,
} from '@/lib/constants/navigation';

describe('isAppNavigationItemActive', () => {
  it('matches exact routes only for exact items', () => {
    expect(
      isAppNavigationItemActive('/dashboard', APP_NAVIGATION_ITEMS[0]),
    ).toBe(true);
    expect(
      isAppNavigationItemActive('/dashboard/accounts', APP_NAVIGATION_ITEMS[0]),
    ).toBe(false);
  });

  it('matches nested routes for prefix items', () => {
    expect(
      isAppNavigationItemActive('/dashboard/accounts', APP_NAVIGATION_ITEMS[1]),
    ).toBe(true);
    expect(
      isAppNavigationItemActive(
        '/dashboard/accounts/account-1',
        APP_NAVIGATION_ITEMS[1],
      ),
    ).toBe(true);
  });
});
