import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';

import { DashboardAnalysisNavigation } from './dashboard-analysis-navigation';

describe('DashboardAnalysisNavigation', () => {
  it('exposes shareable analysis tabs and marks the selected panel', () => {
    render(<DashboardAnalysisNavigation activeAnalysis="allocation" />);

    const performance = screen.getByRole('link', { name: 'Performance' });
    const allocation = screen.getByRole('link', { name: 'Allocation' });

    expect(performance).not.toHaveAttribute('aria-current');
    expect(allocation).toHaveAttribute('aria-current', 'page');
    expect(allocation).toHaveAttribute(
      'href',
      '/dashboard?analysis=allocation#analyses',
    );
    expect(allocation).toHaveClass('rounded-lg');
    expect(allocation).not.toHaveClass('rounded-2xl');
    expect(
      screen.getByRole('button', { name: 'Analyse : Allocation' }),
    ).toBeVisible();
  });

  it('does not activate optimistic feedback for a link opened in another tab', () => {
    const onAnalysisSelect = jest.fn();

    render(
      <DashboardAnalysisNavigation
        activeAnalysis="performance"
        onAnalysisSelect={onAnalysisSelect}
      />,
    );

    fireEvent.click(screen.getByRole('link', { name: 'Allocation' }), {
      ctrlKey: true,
    });

    expect(onAnalysisSelect).not.toHaveBeenCalled();
  });
});
