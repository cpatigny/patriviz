import { describe, expect, it, jest } from '@jest/globals';

import { toasterStyle, toasterToastClassNames } from './sonner';

jest.mock('sonner', () => ({
  Toaster: jest.fn(() => <div data-testid="sonner" />),
}));

describe('Toaster', () => {
  it('uses readable light-theme text while preserving dark overrides', () => {
    expect(toasterStyle).toEqual(
      expect.objectContaining({
        '--error-text': 'rgb(127 29 29)',
        '--normal-text': 'var(--foreground)',
        '--success-text': 'var(--foreground)',
      }),
    );
    expect(toasterToastClassNames.toast).toContain('text-foreground');
    expect(toasterToastClassNames.toast).toContain('dark:text-white');
    expect(toasterToastClassNames.success).toContain('text-foreground');
    expect(toasterToastClassNames.success).toContain('dark:text-white');
    expect(toasterToastClassNames.error).toContain('text-red-900');
    expect(toasterToastClassNames.error).toContain('dark:text-red-100');
  });
});
