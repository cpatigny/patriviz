import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';

import { PositionAnnualPerformanceDialogTrigger } from './position-annual-performance-dialog-trigger';

jest.mock('./position-annual-performance-dialog', () => ({
  PositionAnnualPerformanceDialog: ({
    positionLabel,
  }: {
    positionLabel: string;
  }) => <div role="dialog">Analyse chargée pour {positionLabel}</div>,
}));

describe('PositionAnnualPerformanceDialogTrigger', () => {
  it('keeps the heavy dialog unloaded until the analysis trigger is used', async () => {
    render(
      <PositionAnnualPerformanceDialogTrigger
        accountId="account-1"
        currency="EUR"
        positionId="position-1"
        positionLabel="Air Liquide"
      />,
    );

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: 'Analyse de Air Liquide' }),
    );

    expect(
      await screen.findByText('Analyse chargée pour Air Liquide'),
    ).toHaveTextContent('Analyse chargée pour Air Liquide');
  });
});
