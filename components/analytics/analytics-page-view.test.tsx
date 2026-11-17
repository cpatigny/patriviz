import { render } from '@testing-library/react';

import { AnalyticsPageView } from './analytics-page-view';

it('does not write analytics cookies for historical page views', () => {
  const before = document.cookie;
  render(
    <AnalyticsPageView
      event="landing_viewed"
      pathname="/?utm_source=old"
      source="landing"
    />,
  );
  expect(document.cookie).toBe(before);
});
