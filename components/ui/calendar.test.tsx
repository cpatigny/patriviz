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

  it('renders range days as a continuous horizontal selection', () => {
    render(
      <Calendar
        mode="range"
        month={new Date(2026, 0, 1)}
        selected={{
          from: new Date(2026, 0, 20),
          to: new Date(2026, 0, 22),
        }}
      />,
    );

    const rangeMiddleDay = screen.getByRole('button', {
      name: /21 janvier 2026/i,
    });

    expect(rangeMiddleDay.parentElement?.className).toContain(
      'bg-[var(--app-calendar-range-surface)]',
    );
    expect(rangeMiddleDay.parentElement?.className).toContain(
      '[&_button]:!bg-transparent',
    );
    expect(rangeMiddleDay.parentElement?.className).toContain(
      '[&_button]:!size-(--cell-size)',
    );
    expect(rangeMiddleDay.parentElement?.className).toContain(
      'first:rounded-l-md',
    );
    expect(rangeMiddleDay.parentElement?.className).toContain(
      'last:rounded-r-md',
    );
  });

  it('keeps a single selected range start rounded', () => {
    render(
      <Calendar
        mode="range"
        month={new Date(2026, 0, 1)}
        selected={{
          from: new Date(2026, 0, 20),
        }}
      />,
    );

    const rangeStartDay = screen.getByRole('button', {
      name: /20 janvier 2026/i,
    });

    expect(rangeStartDay).toHaveAttribute('data-range-single', 'true');
    expect(rangeStartDay.className).toContain('!rounded-md');
    expect(rangeStartDay.className).toContain(
      '[[data-range-single=true]&&]:!rounded-md',
    );
  });

  it('keeps a one-day completed range rounded', () => {
    render(
      <Calendar
        mode="range"
        month={new Date(2026, 0, 1)}
        selected={{
          from: new Date(2026, 0, 20),
          to: new Date(2026, 0, 20),
        }}
      />,
    );

    const oneDayRange = screen.getByRole('button', {
      name: /20 janvier 2026/i,
    });

    expect(oneDayRange).toHaveAttribute('data-range-single', 'true');
    expect(oneDayRange.className).toContain(
      '[[data-range-single=true]&&]:!rounded-md',
    );
  });
});
