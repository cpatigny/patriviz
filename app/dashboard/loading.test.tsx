import { render } from '@testing-library/react';

import DashboardLoading, { DashboardCockpitLoading } from './loading';

describe('DashboardLoading', () => {
  it('mirrors the current cockpit and renders only one analysis placeholder', () => {
    const { container } = render(<DashboardLoading />);

    const kpiStrip = container.querySelector(
      '[data-slot="dashboard-loading-kpis"]',
    );
    const primaryRow = container.querySelector(
      '[data-slot="dashboard-loading-primary-row"]',
    );
    const insightRow = container.querySelector(
      '[data-slot="dashboard-loading-insight-row"]',
    );
    const analysisNavigation = container.querySelector(
      '[data-slot="dashboard-loading-analysis-navigation"]',
    );
    const analysisPanels = container.querySelectorAll(
      '[data-slot="dashboard-loading-analysis-panel"]',
    );

    expect(kpiStrip).not.toBeNull();
    expect(kpiStrip?.children).toHaveLength(4);
    expect(primaryRow?.children).toHaveLength(2);
    expect(insightRow?.children).toHaveLength(3);
    expect(analysisNavigation).not.toBeNull();
    expect(analysisPanels).toHaveLength(1);
    expect(
      container.querySelectorAll('[data-slot="dashboard-loading-chart"]'),
    ).toHaveLength(1);
  });

  it('uses a compact mobile analysis selector instead of five cramped tabs', () => {
    const { container } = render(<DashboardLoading />);

    expect(
      container.querySelector(
        '[data-slot="dashboard-loading-mobile-analysis"]',
      ),
    ).not.toBeNull();
    expect(
      container.querySelector(
        '[data-slot="dashboard-loading-desktop-analyses"]',
      ),
    ).not.toBeNull();
  });

  it('reuses the complete cockpit silhouette for the streamed fallback', () => {
    const { container } = render(<DashboardCockpitLoading />);

    expect(
      container.querySelector('[data-slot="dashboard-loading-kpis"]'),
    ).not.toBeNull();
    expect(
      container.querySelector('[data-slot="dashboard-loading-primary-row"]'),
    ).not.toBeNull();
    expect(
      container.querySelector('[data-slot="dashboard-loading-insight-row"]'),
    ).not.toBeNull();
    expect(
      container.querySelector(
        '[data-slot="dashboard-loading-analysis-navigation"]',
      ),
    ).toBeNull();
  });
});
