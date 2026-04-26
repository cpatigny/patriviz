import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { LoadingSpinner } from './loading-spinner';

describe('LoadingSpinner', () => {
  it('renders a decorative spinner icon', () => {
    render(<LoadingSpinner />);

    const spinner = screen.getByTestId('loading-spinner');

    expect(spinner).toBeInTheDocument();
    expect(spinner).toHaveAttribute('aria-hidden', 'true');
  });
});
