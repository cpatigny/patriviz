import { render } from '@testing-library/react';

import DashboardLoading from './loading';

describe('DashboardLoading', () => {
  it('renders the compact KPI strip and deferred detail skeletons', () => {
    const { container } = render(<DashboardLoading />);

    const kpiStrip = container.querySelector(
      'section.grid.overflow-hidden.border.border-border.bg-card.md\\:grid-cols-2.xl\\:grid-cols-4',
    );
    const kpiDetailCard = container.querySelector(
      '[data-slot="card"] .grid.gap-5.lg\\:grid-cols-3',
    );
    const chartSkeletons = container.querySelectorAll(
      '[data-slot="card"] .h-\\[17\\.5rem\\]',
    );

    expect(kpiStrip).not.toBeNull();
    expect(kpiStrip?.classList.contains('rounded-[1.5rem]')).toBe(true);
    expect(kpiStrip?.children).toHaveLength(4);
    expect(chartSkeletons.length).toBeGreaterThanOrEqual(3);
    expect(kpiDetailCard).not.toBeNull();
  });
});
