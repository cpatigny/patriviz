/**
 * @fileoverview Server-only environment validation for runtime configuration.
 */

import 'server-only';

import { z } from 'zod';

const emptyStringToUndefined = (value: unknown) =>
  value === '' ? undefined : value;

const serverEnvSchema = z.object({
  ADMIN_EMAIL: z.preprocess(emptyStringToUndefined, z.email().optional()),
  APP_ALLOWED_HOSTS: z.preprocess(
    emptyStringToUndefined,
    z
      .string()
      .trim()
      .refine(
        (value) =>
          value
            .split(',')
            .map((host) => host.trim())
            .every((host) => host.length > 0 && !host.includes('/')),
        'Expected a comma-separated host allowlist.',
      )
      .optional(),
  ),
  AUTH_GOOGLE_ID: z.string().trim().min(1),
  AUTH_GOOGLE_SECRET: z.string().trim().min(1),
  AUTH_SECRET: z.string().trim().min(1),
  AUTH_URL: z.preprocess(emptyStringToUndefined, z.url().optional()),
  CRON_SECRET: z.preprocess(
    emptyStringToUndefined,
    z.string().trim().min(32).optional(),
  ),
  DATABASE_URL: z.url(),
  LEGAL_AUDIT_SECRET: z.preprocess(
    emptyStringToUndefined,
    z.string().trim().min(32).optional(),
  ),
  REDIS_URL: z.preprocess(
    emptyStringToUndefined,
    z
      .url()
      .refine(
        (url) => ['redis:', 'rediss:'].includes(new URL(url).protocol),
        'Expected a Redis connection URL.',
      )
      .optional(),
  ),
  SENTRY_DSN: z.preprocess(emptyStringToUndefined, z.url().optional()),
  NEXT_PUBLIC_SENTRY_DSN: z.preprocess(
    emptyStringToUndefined,
    z.url().optional(),
  ),
  STRIPE_ESSENTIAL_PRICE_ID: z.preprocess(
    emptyStringToUndefined,
    z.string().trim().min(1).optional(),
  ),
  STRIPE_FREE_FOREVER_COUPON_ID: z.preprocess(
    emptyStringToUndefined,
    z.string().trim().min(1).optional(),
  ),
  STRIPE_PRO_PRICE_ID: z.preprocess(
    emptyStringToUndefined,
    z.string().trim().min(1).optional(),
  ),
  STRIPE_SECRET_KEY: z.preprocess(
    emptyStringToUndefined,
    z.string().trim().min(1).optional(),
  ),
  STRIPE_WEBHOOK_SECRET: z.preprocess(
    emptyStringToUndefined,
    z.string().trim().min(1).optional(),
  ),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

/**
 * Parses server runtime environment variables without exposing their values in
 * error messages.
 *
 * @param env Environment-like object to validate.
 * @returns Validated server environment values.
 * @throws Error when required variables are missing or malformed.
 */
export function parseServerEnv(
  env: Record<string, string | undefined>,
): ServerEnv {
  const result = serverEnvSchema.safeParse(env);

  if (result.success) {
    if (env.NODE_ENV === 'production' && !result.data.REDIS_URL) {
      throw new Error('Invalid server environment configuration: REDIS_URL');
    }

    return result.data;
  }

  const invalidKeys = Array.from(
    new Set(result.error.issues.map((issue) => issue.path.join('.'))),
  )
    .filter(Boolean)
    .sort();

  throw new Error(
    `Invalid server environment configuration: ${invalidKeys.join(', ')}`,
  );
}

/**
 * Reads and validates the current server process environment.
 *
 * @returns Validated server runtime environment.
 */
export function getServerEnv(): ServerEnv {
  return parseServerEnv(process.env);
}
