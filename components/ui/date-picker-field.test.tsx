import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';

import { DatePickerField } from './date-picker-field';

function StatefulDatePickerField({
  onValueChange,
}: {
  onValueChange?: (value: string) => void;
}) {
  const [value, setValue] = useState('');

  return (
    <DatePickerField
      ariaLabel="Date de valorisation"
      hiddenInputName="valuedAt"
      label="Date de valorisation"
      value={value}
      onChange={(nextValue) => {
        setValue(nextValue);
        onValueChange?.(nextValue);
      }}
    />
  );
}

describe('DatePickerField', () => {
  it('reports pending or invalid drafts separately from committed dates', () => {
    const onChange = jest.fn();
    const onDraftValidityChange = jest.fn();
    render(
      <DatePickerField
        label="Date"
        value="2026-04-01"
        onChange={onChange}
        onDraftValidityChange={onDraftValidityChange}
      />,
    );
    const input = screen.getByRole('textbox', { name: 'Date' });
    fireEvent.change(input, { target: { value: '31/02/2026' } });
    expect(onDraftValidityChange).toHaveBeenLastCalledWith(false);
    fireEvent.blur(input);
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.change(input, { target: { value: '01/04/2026' } });
    fireEvent.blur(input);
    expect(onDraftValidityChange).toHaveBeenLastCalledWith(true);
    expect(onChange).toHaveBeenLastCalledWith('2026-04-01');
  });

  it('formats typed French dates and stores the normalized form value', () => {
    const onValueChange = jest.fn();

    render(<StatefulDatePickerField onValueChange={onValueChange} />);

    const input = screen.getByRole('textbox', {
      name: 'Date de valorisation',
    });

    fireEvent.change(input, { target: { value: '16072026' } });

    expect(input).toHaveValue('16/07/2026');

    fireEvent.blur(input);

    expect(onValueChange).toHaveBeenLastCalledWith('2026-07-16');
    expect(screen.getByDisplayValue('2026-07-16')).toHaveAttribute(
      'name',
      'valuedAt',
    );
  });

  it('keeps invalid manual dates in the field and exposes an inline error', () => {
    render(<StatefulDatePickerField />);

    const input = screen.getByRole('textbox', {
      name: 'Date de valorisation',
    });

    fireEvent.change(input, { target: { value: '32132026' } });
    fireEvent.blur(input);

    expect(input).toHaveValue('32/13/2026');
    expect(
      screen.getByText('Saisissez une date au format jj/mm/aaaa.'),
    ).toBeVisible();
    expect(screen.queryByDisplayValue('2026-13-32')).not.toBeInTheDocument();
  });
});
