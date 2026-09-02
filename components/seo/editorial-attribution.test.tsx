import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { EditorialAttribution } from './editorial-attribution';

const author = {
  name: 'Clément Patigny',
  href: '/a-propos',
  role: 'créateur de Patriviz',
};

describe('EditorialAttribution', () => {
  it('renders the creator attribution and reviewed date semantically', () => {
    render(<EditorialAttribution author={author} lastReviewed="2026-09-02" />);

    const attribution = screen.getByRole('complementary', {
      name: 'Informations éditoriales',
    });

    expect(attribution).toHaveTextContent('créateur de Patriviz');
    expect(attribution).not.toHaveTextContent('expert financier');
    expect(
      screen.getByRole('link', { name: 'Clément Patigny' }),
    ).toHaveAttribute('href', '/a-propos');
    expect(screen.getByText('2 septembre 2026')).toHaveAttribute(
      'dateTime',
      '2026-09-02',
    );
    expect(screen.queryByText(/Relu par/)).not.toBeInTheDocument();
  });

  it('renders reviewer details only when supplied', () => {
    render(
      <EditorialAttribution
        author={author}
        lastReviewed="2026-09-02"
        reviewer={{ name: 'Marie Martin', role: 'relectrice éditoriale' }}
      />,
    );

    expect(
      screen.getByText('Relu par Marie Martin, relectrice éditoriale.'),
    ).toBeVisible();
  });

  it('rejects an invalid review date during rendering', () => {
    expect(() =>
      render(
        <EditorialAttribution author={author} lastReviewed="2026-02-30" />,
      ),
    ).toThrow('Invalid editorial review date: 2026-02-30');
  });
});
