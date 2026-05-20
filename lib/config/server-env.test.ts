import { describe, expect, it } from '@jest/globals';

import { parseServerEnv } from './server-env';

jest.mock('server-only', () => ({}));

describe('server env validation', () => {
  it('accepts required server variables and normalizes empty optional values', () => {
    expect(
      parseServerEnv({
        ADMIN_EMAIL: '',
        AUTH_GOOGLE_ID: 'google-client-id',
        AUTH_GOOGLE_SECRET: 'google-client-secret',
        AUTH_SECRET: 'test-auth-secret',
        AUTH_URL: '',
        CRON_SECRET: '',
        DATABASE_URL:
          'postgresql://postgres:postgres@127.0.0.1:5433/patriviz_test?schema=public',
      }),
    ).toEqual({
      ADMIN_EMAIL: undefined,
      AUTH_GOOGLE_ID: 'google-client-id',
      AUTH_GOOGLE_SECRET: 'google-client-secret',
      AUTH_SECRET: 'test-auth-secret',
      AUTH_URL: undefined,
      CRON_SECRET: undefined,
      DATABASE_URL:
        'postgresql://postgres:postgres@127.0.0.1:5433/patriviz_test?schema=public',
    });
  });

  it('reports invalid server env keys without leaking values', () => {
    expect(() =>
      parseServerEnv({
        ADMIN_EMAIL: 'not-an-email',
        AUTH_GOOGLE_ID: '',
        AUTH_GOOGLE_SECRET: 'google-client-secret',
        AUTH_SECRET: 'test-auth-secret',
        AUTH_URL: 'not-a-url',
        CRON_SECRET: 'short',
        DATABASE_URL: 'postgresql://user:password@example.invalid/db',
      }),
    ).toThrow(
      'Invalid server environment configuration: ADMIN_EMAIL, AUTH_GOOGLE_ID, AUTH_URL, CRON_SECRET',
    );
  });
});
