import { describe, expect, it } from '@jest/globals';

import {
  ADMIN_PORTFOLIO_ANALYTICS_REBUILD_SCOPES,
  parseAdminPortfolioAnalyticsRebuildFormData,
} from './admin-portfolio-analytics-rebuild';

describe('admin portfolio analytics rebuild validation', () => {
  it('parses account rebuild scope with profile isolation', () => {
    const formData = new FormData();

    formData.set('scope', ADMIN_PORTFOLIO_ANALYTICS_REBUILD_SCOPES.account);
    formData.set('profileId', ' profile-1 ');
    formData.set('accountId', ' account-1 ');

    expect(parseAdminPortfolioAnalyticsRebuildFormData(formData)).toEqual({
      data: {
        accountId: 'account-1',
        profileId: 'profile-1',
        scope: 'account',
      },
      ok: true,
    });
  });

  it('rejects account rebuilds without a profile id', () => {
    const formData = new FormData();

    formData.set('scope', ADMIN_PORTFOLIO_ANALYTICS_REBUILD_SCOPES.account);
    formData.set('accountId', 'account-1');

    expect(parseAdminPortfolioAnalyticsRebuildFormData(formData)).toEqual({
      ok: false,
    });
  });

  it('parses global rebuild scope without ids', () => {
    const formData = new FormData();

    formData.set('scope', ADMIN_PORTFOLIO_ANALYTICS_REBUILD_SCOPES.all);

    expect(parseAdminPortfolioAnalyticsRebuildFormData(formData)).toEqual({
      data: {
        scope: 'all',
      },
      ok: true,
    });
  });
});
