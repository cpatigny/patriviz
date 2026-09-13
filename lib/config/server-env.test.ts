import { describe, expect, it } from '@jest/globals';

import { parseServerEnv } from './server-env';

jest.mock('server-only', () => ({}));

describe('server env validation', () => {
  it('accepts required server variables and normalizes empty optional values', () => {
    expect(
      parseServerEnv({
        ADMIN_EMAIL: '',
        APP_ALLOWED_HOSTS: '',
        AUTH_GOOGLE_ID: 'google-client-id',
        AUTH_GOOGLE_SECRET: 'google-client-secret',
        AUTH_SECRET: 'test-auth-secret',
        AUTH_URL: '',
        CRON_SECRET: '',
        DATABASE_URL:
          'postgresql://postgres:postgres@127.0.0.1:5433/patriviz_test?schema=public',
        LEGAL_AUDIT_SECRET: '',
        NEXT_PUBLIC_SENTRY_DSN: '',
        REDIS_URL: '',
        RESEND_API_KEY: '',
        SENTRY_DSN: '',
        WITHDRAWAL_EMAIL_FROM: '',
      }),
    ).toEqual({
      ADMIN_EMAIL: undefined,
      APP_ALLOWED_HOSTS: undefined,
      AUTH_GOOGLE_ID: 'google-client-id',
      AUTH_GOOGLE_SECRET: 'google-client-secret',
      AUTH_SECRET: 'test-auth-secret',
      AUTH_URL: undefined,
      CRON_SECRET: undefined,
      DATABASE_URL:
        'postgresql://postgres:postgres@127.0.0.1:5433/patriviz_test?schema=public',
      LEGAL_AUDIT_SECRET: undefined,
      NEXT_PUBLIC_SENTRY_DSN: undefined,
      REDIS_URL: undefined,
      RESEND_API_KEY: undefined,
      SENTRY_DSN: undefined,
      WITHDRAWAL_EMAIL_FROM: undefined,
    });
  });

  it('accepts Redis and Redis TLS connection URLs', () => {
    expect(
      parseServerEnv({
        AUTH_GOOGLE_ID: 'google-client-id',
        AUTH_GOOGLE_SECRET: 'google-client-secret',
        AUTH_SECRET: 'test-auth-secret',
        DATABASE_URL:
          'postgresql://postgres:postgres@127.0.0.1:5433/patriviz_test?schema=public',
        NEXT_PUBLIC_SENTRY_DSN:
          'https://public-key@o123456.ingest.sentry.io/123456',
        REDIS_URL: 'redis://127.0.0.1:6379',
        SENTRY_DSN: 'https://server-key@o123456.ingest.sentry.io/123456',
      }).REDIS_URL,
    ).toBe('redis://127.0.0.1:6379');

    expect(
      parseServerEnv({
        AUTH_GOOGLE_ID: 'google-client-id',
        AUTH_GOOGLE_SECRET: 'google-client-secret',
        AUTH_SECRET: 'test-auth-secret',
        DATABASE_URL:
          'postgresql://postgres:postgres@127.0.0.1:5433/patriviz_test?schema=public',
        REDIS_URL: 'rediss://cache.example.test:6379',
      }).REDIS_URL,
    ).toBe('rediss://cache.example.test:6379');
  });

  it('accepts optional Sentry DSNs', () => {
    expect(
      parseServerEnv({
        AUTH_GOOGLE_ID: 'google-client-id',
        AUTH_GOOGLE_SECRET: 'google-client-secret',
        AUTH_SECRET: 'test-auth-secret',
        DATABASE_URL:
          'postgresql://postgres:postgres@127.0.0.1:5433/patriviz_test?schema=public',
        NEXT_PUBLIC_SENTRY_DSN:
          'https://public-key@o123456.ingest.sentry.io/123456',
        SENTRY_DSN: 'https://server-key@o123456.ingest.sentry.io/123456',
      }),
    ).toMatchObject({
      NEXT_PUBLIC_SENTRY_DSN:
        'https://public-key@o123456.ingest.sentry.io/123456',
      SENTRY_DSN: 'https://server-key@o123456.ingest.sentry.io/123456',
    });
  });

  it('accepts configured withdrawal receipt email settings without requiring them globally', () => {
    expect(
      parseServerEnv({
        AUTH_GOOGLE_ID: 'google-client-id',
        AUTH_GOOGLE_SECRET: 'google-client-secret',
        AUTH_SECRET: 'test-auth-secret',
        DATABASE_URL:
          'postgresql://postgres:postgres@127.0.0.1:5433/patriviz_test?schema=public',
        RESEND_API_KEY: 're_test_placeholder',
        WITHDRAWAL_EMAIL_FROM: 'retractation@example.test',
      }),
    ).toMatchObject({
      RESEND_API_KEY: 're_test_placeholder',
      WITHDRAWAL_EMAIL_FROM: 'retractation@example.test',
    });
  });

  it('rejects malformed withdrawal sender without exposing its value', () => {
    expect(() =>
      parseServerEnv({
        AUTH_GOOGLE_ID: 'google-client-id',
        AUTH_GOOGLE_SECRET: 'google-client-secret',
        AUTH_SECRET: 'test-auth-secret',
        DATABASE_URL:
          'postgresql://postgres:postgres@127.0.0.1:5433/patriviz_test?schema=public',
        WITHDRAWAL_EMAIL_FROM: 'invalid-sender-secret',
      }),
    ).toThrow(
      'Invalid server environment configuration: WITHDRAWAL_EMAIL_FROM',
    );
  });

  it('accepts a comma-separated host allowlist', () => {
    expect(
      parseServerEnv({
        APP_ALLOWED_HOSTS: 'patriviz.com,www.patriviz.com',
        AUTH_GOOGLE_ID: 'google-client-id',
        AUTH_GOOGLE_SECRET: 'google-client-secret',
        AUTH_SECRET: 'test-auth-secret',
        DATABASE_URL:
          'postgresql://postgres:postgres@127.0.0.1:5433/patriviz_test?schema=public',
      }).APP_ALLOWED_HOSTS,
    ).toBe('patriviz.com,www.patriviz.com');
  });

  it('requires production-only operational configuration', () => {
    expect(() =>
      parseServerEnv({
        AUTH_GOOGLE_ID: 'google-client-id',
        AUTH_GOOGLE_SECRET: 'google-client-secret',
        AUTH_SECRET: 'test-auth-secret',
        DATABASE_URL:
          'postgresql://postgres:postgres@127.0.0.1:5433/patriviz_test?schema=public',
        NODE_ENV: 'production',
        REDIS_URL: '',
      }),
    ).toThrow(
      'Invalid server environment configuration: APP_ALLOWED_HOSTS, CRON_SECRET, LEGAL_AUDIT_SECRET, REDIS_URL, STRIPE_ESSENTIAL_ANNUAL_PRICE_ID, STRIPE_ESSENTIAL_PRICE_ID, STRIPE_PRO_ANNUAL_PRICE_ID, STRIPE_PRO_PRICE_ID, STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET',
    );
  });

  it('requires paid billing and operational secrets for production readiness', () => {
    expect(() =>
      parseServerEnv({
        APP_ALLOWED_HOSTS: 'patriviz.com,www.patriviz.com',
        AUTH_GOOGLE_ID: 'google-client-id',
        AUTH_GOOGLE_SECRET: 'google-client-secret',
        AUTH_SECRET: 'test-auth-secret',
        CRON_SECRET: 'test-cron-secret-with-at-least-32-chars',
        DATABASE_URL:
          'postgresql://postgres:postgres@127.0.0.1:5433/patriviz_test?schema=public',
        LEGAL_AUDIT_SECRET: 'test-legal-secret-with-at-least-32-chars',
        NODE_ENV: 'production',
        REDIS_URL: 'redis://127.0.0.1:6379',
        STRIPE_ESSENTIAL_ANNUAL_PRICE_ID: 'price_essential_annual',
        STRIPE_ESSENTIAL_PRICE_ID: 'price_essential',
        STRIPE_PRO_ANNUAL_PRICE_ID: 'price_pro_annual',
        STRIPE_PRO_PRICE_ID: 'price_pro',
        STRIPE_SECRET_KEY: 'sk_live_test',
        STRIPE_WEBHOOK_SECRET: 'whsec_test',
      }),
    ).not.toThrow();
  });

  it('reports invalid server env keys without leaking values', () => {
    expect(() =>
      parseServerEnv({
        ADMIN_EMAIL: 'not-an-email',
        APP_ALLOWED_HOSTS: 'https://patriviz.com',
        AUTH_GOOGLE_ID: '',
        AUTH_GOOGLE_SECRET: 'google-client-secret',
        AUTH_SECRET: 'test-auth-secret',
        AUTH_URL: 'not-a-url',
        CRON_SECRET: 'short',
        DATABASE_URL: 'postgresql://user:password@example.invalid/db',
        LEGAL_AUDIT_SECRET: 'short',
        NEXT_PUBLIC_SENTRY_DSN: 'not-a-url',
        REDIS_URL: 'https://cache.example.invalid',
        SENTRY_DSN: 'not-a-url',
      }),
    ).toThrow(
      'Invalid server environment configuration: ADMIN_EMAIL, APP_ALLOWED_HOSTS, AUTH_GOOGLE_ID, AUTH_URL, CRON_SECRET, LEGAL_AUDIT_SECRET, NEXT_PUBLIC_SENTRY_DSN, REDIS_URL, SENTRY_DSN',
    );
  });
});
