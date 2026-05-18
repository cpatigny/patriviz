import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { SiteFooter } from './site-footer';

describe('SiteFooter', () => {
  it('renders the public privacy policy link', () => {
    render(<SiteFooter />);

    expect(
      screen.getByRole('link', { name: 'Politique de confidentialité' }),
    ).toHaveAttribute('href', '/confidentialite');
  });
});
