/**
 * @fileoverview Server-side structured logging helpers for privacy-safe
 * production diagnostics.
 */

import 'server-only';

export type ServerLogLevel = 'debug' | 'error' | 'info' | 'warn';

export type ServerLogFieldValue = boolean | number | string | null | undefined;

export type ServerLogFields = Readonly<Record<string, ServerLogFieldValue>>;

export type ServerLogInput = {
  event: string;
  fields?: ServerLogFields;
  level: ServerLogLevel;
};

export type ServerLogEntry = {
  environment: string;
  event: string;
  fields: Record<string, boolean | number | string | null>;
  level: ServerLogLevel;
  schemaVersion: 1;
  service: 'patriviz-web';
  timestamp: string;
};

/**
 * Builds the canonical Patriviz server log event shape.
 *
 * @param input Event name, severity, and privacy-safe metadata.
 * @returns A structured log entry ready for JSON serialization.
 */
export function createServerLogEntry(input: ServerLogInput): ServerLogEntry {
  return {
    environment: process.env.NODE_ENV ?? 'development',
    event: input.event,
    fields: normalizeServerLogFields(input.fields),
    level: input.level,
    schemaVersion: 1,
    service: 'patriviz-web',
    timestamp: new Date().toISOString(),
  };
}

/**
 * Writes one structured server log event to stdout or stderr.
 *
 * @param input Event name, severity, and privacy-safe metadata.
 */
export function writeServerLog(input: ServerLogInput): void {
  const line = JSON.stringify(createServerLogEntry(input));

  if (input.level === 'error') {
    console.error(line);
    return;
  }

  if (input.level === 'warn') {
    console.warn(line);
    return;
  }

  console.info(line);
}

function normalizeServerLogFields(
  fields: ServerLogFields | undefined,
): Record<string, boolean | number | string | null> {
  const normalized: Record<string, boolean | number | string | null> = {};

  for (const [key, value] of Object.entries(fields ?? {})) {
    if (value !== undefined) {
      normalized[key] = value;
    }
  }

  return normalized;
}
