import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { MetricShareBar } from './metric-share-bar';

describe('MetricShareBar', () => {
  it('renders an accessible share meter', () => {
    render(<MetricShareBar label="Part de PEA" percentage={42.5} />);

    const meter = screen.getByRole('meter', { name: 'Part de PEA' });

    expect(meter).toHaveAttribute('aria-valuenow', '42.5');
  });

  it('clamps invalid percentages to the meter bounds', () => {
    render(<MetricShareBar label="Part surdimensionnée" percentage={120} />);

    expect(
      screen.getByRole('meter', { name: 'Part surdimensionnée' }),
    ).toHaveAttribute('aria-valuenow', '100');
  });
});
