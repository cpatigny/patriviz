import { describe, expect, it } from '@jest/globals';
import { render } from '@testing-library/react';

import { JsonLdScript } from './json-ld-script';

describe('JsonLdScript', () => {
  it('escapes HTML-sensitive characters when serializing JSON-LD', () => {
    const { container } = render(
      <JsonLdScript
        data={{
          '@context': 'https://schema.org',
          description: '<script>alert("xss")</script>',
        }}
      />,
    );

    const script = container.querySelector(
      'script[type="application/ld+json"]',
    );

    expect(script?.innerHTML).toContain('\\u003cscript>');
    expect(script?.innerHTML).not.toContain('<script>alert');
  });
});
