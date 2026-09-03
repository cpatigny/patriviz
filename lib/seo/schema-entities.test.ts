import { describe, expect, it } from '@jest/globals';

import { SCHEMA_ENTITY_IDS } from './schema-entities';

describe('SCHEMA_ENTITY_IDS', () => {
  it('provides the stable Patriviz entity identifiers used by public schema graphs', () => {
    expect(SCHEMA_ENTITY_IDS).toEqual({
      organization: 'https://patriviz.com/#organization',
      website: 'https://patriviz.com/#website',
      software: 'https://patriviz.com/#software',
    });
  });
});
