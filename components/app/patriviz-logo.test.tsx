import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { PatrivizLogo } from './patriviz-logo';

describe('PatrivizLogo', () => {
  it('renders the Patriviz wordmark and decorative mark by default', () => {
    const { container } = render(<PatrivizLogo />);

    expect(screen.getByText('Patriviz')).toBeVisible();
    expect(container.querySelector('svg')).toHaveAttribute(
      'aria-hidden',
      'true',
    );
  });

  it('can render the mark without the wordmark', () => {
    render(<PatrivizLogo showWordmark={false} />);

    expect(screen.queryByText('Patriviz')).not.toBeInTheDocument();
  });
});
