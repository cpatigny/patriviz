import {
  getAccountFiscalSectionActions,
  getAccountFiscalSectionHref,
} from './account-fiscal-section-link';

describe('account fiscal section links', () => {
  it('keeps a fiscal anchor while selecting the fiscal account section', () => {
    expect(
      getAccountFiscalSectionHref('/accounts/account-1#tax-assumptions'),
    ).toBe('/accounts/account-1?tab=fiscal#tax-assumptions');
  });

  it('keeps non-account destinations unchanged', () => {
    expect(getAccountFiscalSectionHref('/settings#tax-settings')).toBe(
      '/settings#tax-settings',
    );
    expect(getAccountFiscalSectionHref(null)).toBeNull();
  });

  it('updates every account-tax action without changing its label', () => {
    expect(
      getAccountFiscalSectionActions([
        { href: '/accounts/account-1#tax-history', label: 'Historique fiscal' },
        { href: '/settings#tax-settings', label: 'Profil fiscal' },
      ]),
    ).toEqual([
      {
        href: '/accounts/account-1?tab=fiscal#tax-history',
        label: 'Historique fiscal',
      },
      { href: '/settings#tax-settings', label: 'Profil fiscal' },
    ]);
  });
});
