import { describe, expect, it } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';

import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxInputGroup,
  ComboboxItem,
  ComboboxItemIndicator,
  ComboboxList,
  ComboboxSearchIcon,
  ComboboxTrigger,
} from './combobox';

type Framework = {
  label: string;
  value: string;
};

const frameworks: Framework[] = [
  { label: 'Next.js', value: 'next' },
  { label: 'SvelteKit', value: 'sveltekit' },
];

function TestCombobox() {
  const [value, setValue] = useState<Framework | null>(null);

  return (
    <Combobox
      items={frameworks}
      value={value}
      onValueChange={setValue}
      itemToStringValue={(item) => item.value}
    >
      <ComboboxInputGroup>
        <ComboboxSearchIcon />
        <ComboboxInput
          aria-label="Framework"
          placeholder="Select a framework"
          className="border-0 bg-transparent py-0 pr-10 pl-9 shadow-none focus-visible:border-0 focus-visible:ring-0"
        />
        <ComboboxTrigger />
      </ComboboxInputGroup>
      <ComboboxContent>
        <ComboboxEmpty>No items found.</ComboboxEmpty>
        <ComboboxList>
          {(item: Framework) => (
            <ComboboxItem key={item.value} value={item}>
              <ComboboxItemIndicator />
              <span>{item.label}</span>
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}

describe('Combobox', () => {
  it('renders the selected item label in the input', () => {
    render(<TestCombobox />);

    const input = screen.getByRole('combobox', { name: 'Framework' });

    fireEvent.click(screen.getByRole('button'));
    fireEvent.click(screen.getByRole('option', { name: 'Next.js' }));

    expect(input).toHaveValue('Next.js');
  });
});
