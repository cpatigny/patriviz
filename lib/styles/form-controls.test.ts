import { describe, expect, it } from '@jest/globals';

import { appFormControlClassName } from './form-controls';

describe('appFormControlClassName', () => {
  it('uses a lighter placeholder in light theme while preserving the dark placeholder color', () => {
    expect(appFormControlClassName).toContain(
      'placeholder:text-muted-foreground/55',
    );
    expect(appFormControlClassName).toContain(
      'dark:placeholder:text-app-text-subtle',
    );
  });
});
