import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { LoadingSpinner } from './loading-spinner';

describe('LoadingSpinner', () => {
  it('renders an accessible loading status icon', () => {
    render(<LoadingSpinner />);

    const spinner = screen.getByRole('status', { name: 'Loading' });

    expect(spinner).toBeInTheDocument();
    expect(spinner).toHaveAttribute('data-testid', 'loading-spinner');
  });
});
