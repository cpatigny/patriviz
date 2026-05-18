/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { captureServerError } from './server-error-tracking';

jest.mock('server-only', () => ({}));

describe('server error tracking', () => {
  const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

  beforeEach(() => {
    errorSpy.mockClear();
  });

  it('emits structured error logs without raw error messages', () => {
    captureServerError(new Error('portfolio owner email owner@example.com'), {
      event: 'dashboard.secondary.load_failed',
      operation: 'load_dashboard_secondary_data',
      route: '/dashboard',
    });

    expect(errorSpy).toHaveBeenCalledTimes(1);
    const [line] = errorSpy.mock.calls[0] ?? [];
    expect(typeof line).toBe('string');
    expect(line).not.toContain('owner@example.com');
    expect(line).not.toContain('portfolio owner email');

    const entry = JSON.parse(String(line)) as {
      event: string;
      fields: Record<string, string>;
      level: string;
      service: string;
    };
    expect(entry).toMatchObject({
      event: 'dashboard.secondary.load_failed',
      level: 'error',
      service: 'patriviz-web',
    });
    expect(entry.fields).toMatchObject({
      errorMessageHash: expect.any(String),
      errorType: 'Error',
      operation: 'load_dashboard_secondary_data',
      route: '/dashboard',
    });
  });
});
