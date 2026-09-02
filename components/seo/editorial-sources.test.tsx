import { render, screen } from '@testing-library/react';

import { EditorialSources } from './editorial-sources';

describe('EditorialSources', () => {
  it('renders a descriptive HTTPS link as a compact official reference note', () => {
    render(
      <EditorialSources
        sectionTitle="Fiscalité des placements"
        sources={[
          {
            href: 'https://www.impots.gouv.fr/particulier',
            label: 'Impots.gouv.fr : fiscalité des particuliers',
          },
        ]}
      />,
    );

    expect(
      screen.getByRole('complementary', {
        name: 'Sources — Fiscalité des placements',
      }),
    ).toBeVisible();
    expect(screen.getByText('Référence officielle')).toBeVisible();
    expect(
      screen.getByRole('link', {
        name: 'Impots.gouv.fr : fiscalité des particuliers',
      }),
    ).toHaveAttribute('href', 'https://www.impots.gouv.fr/particulier');
    expect(
      screen.getByRole('link', {
        name: 'Impots.gouv.fr : fiscalité des particuliers',
      }),
    ).not.toHaveAttribute('target', '_blank');
  });

  it('does not render an empty sources landmark', () => {
    render(
      <EditorialSources sectionTitle="Section sans source" sources={[]} />,
    );

    expect(screen.queryByRole('complementary')).toBeNull();
  });
});
