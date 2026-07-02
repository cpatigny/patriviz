import { describe, expect, it, jest } from '@jest/globals';
import { render, screen, within } from '@testing-library/react';

import { PositionStatusTabs } from './position-status-tabs';

describe('PositionStatusTabs', () => {
  it('renders visible count pills in light and dark themes', () => {
    render(
      <PositionStatusTabs
        activeCount={1}
        activeLabel="Solde"
        archivedCount={0}
        value="active"
        onValueChange={jest.fn()}
      />,
    );

    const activeTab = screen.getByRole('tab', { name: 'Solde 1' });
    const activeCount = within(activeTab).getByText('1');

    expect(activeCount).toHaveClass(
      'border-border',
      'bg-muted',
      'text-foreground',
      'dark:border-white/10',
      'dark:bg-black/45',
      'dark:text-white',
    );
  });
});
