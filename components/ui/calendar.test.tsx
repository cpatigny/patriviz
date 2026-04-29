import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from '@jest/globals';

import { Calendar } from '@/components/ui/calendar';

describe('Calendar', () => {
  it('keeps the month caption centered and uses rounded day states', () => {
    render(
      <Calendar
        mode="single"
        month={new Date(2026, 3, 1)}
        selected={new Date(2026, 3, 29)}
      />,
    );

    expect(screen.getAllByRole('combobox')).toHaveLength(2);

    const selectedDay = screen.getByRole('button', { name: /29 avril 2026/i });
    expect(selectedDay.className).toContain('rounded-md');
  });

  it('navigates to the next month from the header arrow', () => {
    render(<Calendar mode="single" defaultMonth={new Date(2026, 3, 1)} />);

    fireEvent.click(screen.getByRole('button', { name: 'Mois suivant' }));

    expect(
      screen.getByRole('combobox', { name: 'Choisir le mois' }),
    ).toHaveValue('4');
  });
});
