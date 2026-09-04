import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';

import { EditorialAttribution } from './editorial-attribution';

describe('EditorialAttribution', () => {
  it('renders Patriviz ownership and the reviewed date as compact metadata', () => {
    render(<EditorialAttribution lastReviewed="2026-09-02" />);

    const attribution = screen.getByRole('complementary', {
      name: 'Informations éditoriales',
    });

    expect(attribution).toHaveTextContent('Publié et maintenu par Patriviz');
    expect(screen.queryByText('Clément Patigny')).not.toBeInTheDocument();
    expect(screen.getByText('2 septembre 2026')).toHaveAttribute(
      'dateTime',
      '2026-09-02',
    );
    expect(screen.queryByText(/Relu par/)).not.toBeInTheDocument();
  });

  it('renders the editorial information in initial server HTML', () => {
    const html = renderToStaticMarkup(
      <EditorialAttribution lastReviewed="2026-09-02" />,
    );

    expect(html).toContain('aria-label="Informations éditoriales"');
    expect(html).toContain('Publié et maintenu par Patriviz');
    expect(html).toContain(
      '<time dateTime="2026-09-02">2 septembre 2026</time>',
    );
    expect(html).not.toContain('<aside');
  });

  it('rejects an invalid review date during rendering', () => {
    expect(() =>
      render(<EditorialAttribution lastReviewed="2026-02-30" />),
    ).toThrow('Invalid editorial review date: 2026-02-30');
  });
});
