import { render } from '@testing-library/react';

import { DashboardDeferredSectionsClient } from './dashboard-deferred-sections-client';

jest.mock('./dashboard-deferred-sections-charts', () => ({
  DashboardDeferredSectionsCharts: () => <section>Graphiques chargés</section>,
}));

describe('DashboardDeferredSectionsClient', () => {
  it('keeps dashboard charts spaced inside the lazy-load wrapper', () => {
    const { container } = render(
      <DashboardDeferredSectionsClient
        currency="EUR"
        data={{
          annualPerformanceRows: [],
          capitalInvestmentTimeline: [],
          investmentValueTimeline: [],
          wealthTimeline: [],
        }}
      />,
    );

    const wrapper = container.firstElementChild;

    expect(wrapper).not.toBeNull();
    expect(wrapper?.className).toContain('grid');
    expect(wrapper?.className).toContain('min-w-0');
    expect(wrapper?.className).toContain('gap-4');
  });
});
